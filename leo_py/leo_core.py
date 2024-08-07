import logging
import time
from typing import Tuple
import math
import sys
from pathlib import Path

import roslibpy
import roslibpy.actionlib
import roslibpy.tf
import yaml
import cv2
import base64
from PIL import Image

LEO_ADDR = "192.168.31.200"
logging.basicConfig(level=logging.INFO)

def process_qrcode(img: Image.Image, threshold: int):
    from pyzbar.pyzbar import decode
    img = img.convert('L')
    table  =  []
    for  i  in  range( 256 ):
        if  i  <  threshold:
            table.append(0)
        else :
            table.append(1)
    #  convert to binary image by the table 
    bim  = img.point(table,"1")
    return decode(bim)

class LEOCore:
    """
    LEO 机器人核心控制类
    """

    APRILTAG_RATE = 1000 # AprilTag坐标系转换比例(AprilTag：单位m，Dobot：单位mm)

    dobot_error = 0.001 # 机械臂误差
    grab_height = -25 # 机械臂抓取高度
    EXPRESS_ON_DRIVER_TO_GET = {"ptpMode":1,"x":93.69,"y":210.91,"z":20,"r":60} # 小车上的快递位置
    DOBOT_DEAFULT_POSITION = (1,0,170,40,0) # 机械臂默认位置

    def __init__(self) -> None:
        self.__ros = roslibpy.Ros(host=LEO_ADDR, port=9090)
        self.__ros.run()
        self.seq = 0
        self.goal_id = 0
        self.apriltag_msg = {} # 格式： {id:{"x": 1.0, "y": 1.0, "z": 1.0}}
        self.express_list = [] # 小车当前货物目的地列表，使用pop和append操作

    def init(self) -> None:
        """初始化"""
        
        # 设置机械臂JUMP模式参数
        self._dobot_set_ptp_jump_params(20, 100)
        # 校准机械臂
        self._dobot_init()

    # 初始化服务
    def _load_config(self):
        """加载配置文件"""
        with open(Path(__file__).parent / "setting.yaml", mode="r",encoding="utf-8") as f:
            config = yaml.safe_load(f)
            #print(json.dumps(config,indent=2))

            self.origin = config["Origin"]

            self.dobot_default_postion = config["DobotDefaultPostion"]
            self.dobot_scan_postion = config["DobotScanPostion"]

            self.shelves = config["Shelves"]
            self.boxes = config["Boxes"]
            self.shelf_aprl = config["ShelfApril"]
            self.apriltag_setting = config["AprilTagSetting"]

    def _drvier_init(self):
        """初始化AMCL"""
        client = roslibpy.Service(self.__ros, "/global_localization", "")
        logging.info("初始化AMCL")
        client.call(roslibpy.ServiceRequest({}))

    def _dobot_init(self) -> None:
        """安全复位"""
        logging.info("开始安全复位")
        try:
            self._dobot_set_position(1, 200, 0, 100, -90)
            client = roslibpy.Service(self.__ros, "/DobotServer/SetHOMECmd", "dobot/SetHOMECmd")
            logging.info("开始校准机械臂")
            client.call(roslibpy.ServiceRequest({}))
            time.sleep(25)
            logging.info("校准机械臂完成")
            self._dobot_set_position(0,0,150,-35,0)
        except Exception as e:
            logging.error("设置dobot复位失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("设置dobot复位成功")

    def _apriltag_init(self):
        """实时监听AprilTag信息并更新属性"""
        def update_info(msg: dict):
            self.apriltag_msg = {}
            for detection  in msg.get("detections"): 
                apriltag_id = detection.get("id")[0]
                if apriltag_id >= 0:
                    self.apriltag_msg[apriltag_id] = detection["pose"]["pose"]["pose"]["position"]

        listener = roslibpy.Topic(self.__ros, "/tag_detections", "apriltag_ros/AprilTagDetectionArray")
        listener.subscribe(update_info)

    # 小车底盘相关
    def _driver_set_position(self,x:float,y:float,theta:float) -> bool:
        """
        设置小车底盘相对于建图原点位置

        :param x: x坐标 单位：m
        :param y: y坐标 单位：m
        :param theta: 旋转角度 单位：角度
        """
        def show_position(msg):
            pose = msg["base_position"]["pose"]
            logging.debug("当前状态：{}".format(goal.status))
            logging.debug("小车运动中，当前位置：{}，朝向：{}".format(pose["position"],pose["orientation"]))

        logging.info("设置小车目标位置：({},{},{})".format(x,y,theta))
        self.goal_id += 1
        data = {
            "target_pose":{
                "header":{
                    "seq": self.seq,
                    "stamp":{
                        "secs": 0,
                        "nsecs": 0
                    },
                    "frame_id": "map"
                },
                "pose": {
                    "position": {
                        "x": x,
                        "y": y,
                        "z": 0.0
                    },
                    "orientation": {
                        "x": 0.0,
                        "y": 0.0,
                        "z": math.sin(math.radians(theta) / 2.0),
                        "w": math.cos(math.radians(theta) / 2.0)
                    }
                }
            }
        }
        
        action_client = roslibpy.actionlib.ActionClient(self.__ros, "/move_base", "move_base_msgs/MoveBaseAction")
        goal = roslibpy.actionlib.Goal(action_client, roslibpy.Message(data))
        goal.on("feedback", show_position)
        try:
            goal.send()
            logging.info("小车底盘位置设置成功，正在等待小车抵达目的地")
            goal.wait()
        except KeyboardInterrupt:
            logging.warning("检测到键盘中断，停止小车运动")
            self._driver_stop_position()
            sys.exit()
        except Exception as e:
            logging.error("设置小车底盘位置失败，错误信息：{}".format(e))
            self._driver_stop_position()
            sys.exit()
        else:
            logging.info("小车抵达目的地")
        finally:
            action_client.dispose()

    def _driver_stop_position(self) -> None:
        """停止小车底盘！！！goal.cancel()无法使用"""
        try:
            talker = roslibpy.Topic(self.__ros, "/move_base/cancel", "actionlib_msgs/GoalID")
            talker.publish(roslibpy.Message({}))
        except Exception as e:
            logging.error("停止小车底盘失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("小车底盘停止成功")
        finally:
            time.sleep(0.1)
            talker.unadvertise()

    # 机械臂相关
    def _dobot_set_ptp_jump_params(self,jump_height:float, z_limit:float) -> bool:
        """
        设置机械臂JUMP模式参数

        :param jump_height: 抬升高度
        :param z_limit: 最大抬升高度
        :return: err_flag: 错误标志
        """
        logging.info("开始设置机械臂JUMP模式参数")
        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/SetPTPJumpParams", "dobot/SetPTPJumpParams")
            params =  {
                "jumpHeight": jump_height,
                "zLimit": z_limit
            }
            client.call(roslibpy.ServiceRequest(params))
        except Exception as e:
            logging.error("设置机械臂JUMP模式参数失败，错误信息：{}".format(e))
            sys.exit()

    def _dobot_get_position(self) -> Tuple[float,float,float,float,Tuple[float,float,float]]:
        """
        获取机械臂位置

        :return: x,y,z,r: 位置坐标
        :return: jointAngle: 关节角度
        """
        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/GetPose", "dobot/GetPose")
            result = client.call(roslibpy.ServiceRequest({}))
            x = result.get("x")
            x = result.get("x")
            y = result.get("y")
            z = result.get("z")
            r = result.get("r")
            jointAngle = tuple(result.get("jointAngle"))
        except Exception as e:
            logging.error("获取dobot位置失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("获取dobot位置成功")
            logging.info(f"机械臂坐标系:({x}，{y}，{z},{r})，机械臂关节轴{jointAngle}")
        
            return x,y,z,r,jointAngle
    
    def _dobot_position_wait(self, expected_x:float, expected_y:float, expected_z:float, expected_r:float) -> None:
        """
        等待dobot完成移动

        :param expected_x: 期望x坐标
        :param expected_y: 期望y坐标
        :param expected_z: 期望z坐标
        :param expected_r: 期望r坐标
        """
        while True:
            now_x, now_y, now_z, now_r, _ = self._dobot_get_position()
            logging.debug("机械臂运动中，当前位置：({},{},{},{})".format(now_x,now_y,now_z,now_r))
            if (
                abs(now_x-expected_x) < self.dobot_error 
                and abs(now_y-expected_y) < self.dobot_error 
                and abs(now_z-expected_z) < self.dobot_error 
                and abs(now_r-expected_r) < self.dobot_error
            ):
                break
                
            time.sleep(0.5)
    
    def _dobot_set_position(self,ptpMode:int, x:float, y:float, z:float, r:float = 0.0) -> None:
        """
        设置机械臂位置

        :param ptpMode: 位置模式
        :param x: x坐标
        :param y: y坐标
        :param z: z坐标
        :param r: r坐标
        """
        if not ptpMode in (0,1,2):
            logging.error("暂不支持该ptpMode：{}".format(ptpMode))
            sys.exit()
        
        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/SetPTPCmd", "dobot/SetPTPCmd")
            params = {
                "ptpMode": ptpMode,
                "x": x,
                "y": y,
                "z": z,
                "r": r
            }
            client.call(roslibpy.ServiceRequest(params))
            self._dobot_position_wait(x, y, z, r)
        except Exception as e:
            logging.error("设置dobot位置失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("设置dobot位置成功")
    
    def _dobot_set_suction_cup(self, enable_ctrl:bool, suck:bool) -> None:
        """
        吸盘控制

        :param enable_ctrl: 是否启用控制
        :param suck: ture: 吸附 false: 释放
        """
        if enable_ctrl:
            _enable_ctrl = 1
        else:
            _enable_ctrl = 0

        if suck:
            _suck = 1
        else:
            _suck = 0

        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/SetEndEffectorSuctionCup", "dobot/SetEndEffectorSuctionCup")
            params = {
                "enableCtrl": _enable_ctrl,
                "suck": _suck
            }
            client.call(roslibpy.ServiceRequest(params))
        except Exception as e:
            logging.error("设置dobo吸盘失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("设置dobot吸盘成功")

    def _dobot_shelf_express_catch(self, x:float, y:float, z:float, r:float) -> None:
        """机械臂抓取货物，并将快递放置在车斗上"""
        self._dobot_set_position(1, x, y, z, r)
        self._dobot_set_position(2, x, y+110, z, r)
        self._dobot_set_position(2, x, y+50, z, r)
        
        self._dobot_set_position(2, x, y+50, z-10, r)
        self._dobot_set_suction_cup(True, True)
        time.sleep(0.5)
        self._dobot_set_position(2, x, y+110, z, r)
        self._dobot_set_position(2, x, y, z, r)
        self._dobot_set_position(*self.DOBOT_DEAFULT_POSITION)
        self._dobot_set_suction_cup(False, False)

    def _dobot_catch_in_driver(self, num:int) -> None:
        """机械臂抓取车斗上的快递"""
        self._dobot_set_position(self.EXPRESS_ON_DRIVER_TO_GET["ptpMode"], self.EXPRESS_ON_DRIVER_TO_GET["x"], self.EXPRESS_ON_DRIVER_TO_GET["y"], self.EXPRESS_ON_DRIVER_TO_GET["z"], self.EXPRESS_ON_DRIVER_TO_GET["r"])
        if num == 1:
            self._dobot_set_position(self.EXPRESS_ON_DRIVER_TO_GET["ptpMode"], self.EXPRESS_ON_DRIVER_TO_GET["x"], self.EXPRESS_ON_DRIVER_TO_GET["y"], self.EXPRESS_ON_DRIVER_TO_GET["z"]-87, self.EXPRESS_ON_DRIVER_TO_GET["r"])
        if num == 2:
            self._dobot_set_position(self.EXPRESS_ON_DRIVER_TO_GET["ptpMode"], self.EXPRESS_ON_DRIVER_TO_GET["x"], self.EXPRESS_ON_DRIVER_TO_GET["y"], self.EXPRESS_ON_DRIVER_TO_GET["z"]-50, self.EXPRESS_ON_DRIVER_TO_GET["r"])
        time.sleep(0.5)
        self._dobot_set_suction_cup(True, True)
        self._dobot_set_position(self.EXPRESS_ON_DRIVER_TO_GET["ptpMode"], self.EXPRESS_ON_DRIVER_TO_GET["x"], self.EXPRESS_ON_DRIVER_TO_GET["y"], self.EXPRESS_ON_DRIVER_TO_GET["z"], self.EXPRESS_ON_DRIVER_TO_GET["r"])
            
    def _dobot_set_scan_postion(self):
        """AprilTag观察位"""
        self._dobot_set_position(1,0,-200,50,-90)
        self._dobot_set_position(*self.dobot_scan_postion)

    def _dobot_catch_shelf_with_calibration(self, id: int, is_hight: bool):
        """
        抓取快递柜上的快递（AprilTag校准）

        :param id: 货架ID编号
        :param is_hight: 是否是第二层货架
        """
        # 根据货架id获得对应的tagID
        if is_hight:
            lt_id, rt_id, _, _ = self.shelf_aprl[id] 
        else:
            _, _, lt_id, rt_id = self.shelf_aprl[id]
        self._dobot_set_scan_postion()

        MAX_TRIES = 5
        tries = MAX_TRIES
        while tries > 0:
            logging.info(f"正在尝试第{MAX_TRIES - tries}次")
            time.sleep(1)
            tries -= 1
            x, y, z, r, _ = self._dobot_get_position()
            print(x,y,z,r)
            lt = self.apriltag_msg.get(lt_id, {})
            rt = self.apriltag_msg.get(rt_id, {})
            if lt and rt:
                deviation_x = (lt["y"] + rt["y"]) * leo.APRILTAG_RATE - 5
                self._dobot_set_position(1, x+deviation_x, y, z, r)
                logging.info("发现两个AprilTag")
                break
            elif lt or rt:
                if lt:  # 看到左边的标签
                    if lt["y"] < 0:
                        logging.info("向机械臂的x负方向小幅度移动")
                        self._dobot_set_position(2, x-self.apriltag_setting["Y"]["MiniCalibration"], y, z, r)
                        continue
                    if lt["y"] >= 0:
                        logging.info("向机械臂的x负方向大幅度移动")
                        self._dobot_set_position(2, x-self.apriltag_setting["Y"]["MaxCalibration"], y, z, r)
                        continue
                else:   # 看到有边的标签
                    if rt["y"] > 0:
                        logging.info("向机械臂的x正方向小幅度移动")
                        self._dobot_set_position(2, x+self.apriltag_setting["Y"]["MiniCalibration"], y, z, r)
                        continue
                    if rt["y"] <= 0:
                        logging.info("向机械臂的x正方向大幅度移动")
                        self._dobot_set_position(2, x+self.apriltag_setting["Y"]["MaxCalibration"], y, z, r)
                        continue
            else:
                logging.error("未发现AprilTag")
            
            
        if tries < MAX_TRIES:
            logging.error("超出最大尝试次数")

        x, y, z, r, angle = self._dobot_get_position()
        lt = self.apriltag_msg.get(lt_id, {})
        rt = self.apriltag_msg.get(rt_id, {})

        if lt and rt:
            deviation_z = ((lt["x"] + rt["x"]) * leo.APRILTAG_RATE) / 2 + self.apriltag_setting["X"]["Height"]
            deviation_y = ((lt["z"] + rt["z"]) * leo.APRILTAG_RATE) / 2 + self.apriltag_setting["Z"]["Distance"]
            logging.info(f"发现两个AprilTag，校准后Y：{y + deviation_y}\t校准后Z：{z + deviation_z}")
        elif lt or rt:
            deviation_z = (lt.get("x", 0) + rt.get("x",0))* leo.APRILTAG_RATE + self.apriltag_setting["X"]["Height"]
            deviation_y = (lt.get("z", 0) + rt.get("z", 0)) * leo.APRILTAG_RATE + self.apriltag_setting["Z"]["Distance"]
            logging.warn(f"只发现一个AprilTag，校准后Y：{y + deviation_y}\t校准后Z：{z + deviation_z}")
        else:
            if is_hight:
                _, config_y, config_z, _ = self.shelves[id]["DobotPositionHight"]
            else:
                _, config_y, config_z, _ = self.shelves[id]["DobotPositionLow"]
            
            logging.error(f"未发现AprilTag，从配置文件读取Y：{config_y}\tZ:{config_z}")
            deviation_y = config_y - y
            deviation_z = config_z - z
        print(f"({x},{y+deviation_y},{z+deviation_z},{angle[0]-90}")
        # self._dobot_shelf_express_catch(x, y+deviation_y, z+deviation_z, angle[0]-90)

    def _dobot_catch_shelf_with_calibration_only_single_way(self, id: int, is_hight: bool):
        """抓取快递柜上的快递（AprilTag单方向校准）

        :param id: 货架ID编号
        :param is_hight: 是否是第二层货架"""
        # 根据货架id获得对应的tagID
        if is_hight:
            lt_id, rt_id, _, _ = self.shelf_aprl[id] 
        else:
            _, _, lt_id, rt_id = self.shelf_aprl[id]
        self._dobot_set_scan_postion()

        MAX_TRIES = 5
        tries = MAX_TRIES
        while tries > 0:
            logging.info(f"正在尝试第{MAX_TRIES - tries}次")
            time.sleep(1)
            tries -= 1
            x, y, z, r, _ = self._dobot_get_position()
            lt = self.apriltag_msg.get(lt_id, {})
            rt = self.apriltag_msg.get(rt_id, {})
            if lt and rt:
                deviation_x = (lt["y"] + rt["y"]) * leo.APRILTAG_RATE - 5
                self._dobot_set_position(1, x+deviation_x, y, z, r)
                logging.info("发现两个AprilTag")
                break
            elif lt or rt:
                if lt:  # 看到左边的标签
                    if lt["y"] < 0:
                        logging.info("向机械臂的x负方向小幅度移动")
                        self._dobot_set_position(2, x-self.apriltag_setting["Y"]["MiniCalibration"], y, z, r)
                        continue
                    if lt["y"] >= 0:
                        logging.info("向机械臂的x负方向大幅度移动")
                        self._dobot_set_position(2, x-self.apriltag_setting["Y"]["MaxCalibration"], y, z, r)
                        continue
                else:   # 看到有边的标签
                    if rt["y"] > 0:
                        logging.info("向机械臂的x正方向小幅度移动")
                        self._dobot_set_position(2, x+self.apriltag_setting["Y"]["MiniCalibration"], y, z, r)
                        continue
                    if rt["y"] <= 0:
                        logging.info("向机械臂的x正方向大幅度移动")
                        self._dobot_set_position(2, x+self.apriltag_setting["Y"]["MaxCalibration"], y, z, r)
                        continue
            else:
                logging.error("未发现AprilTag")
            
            
        if tries < MAX_TRIES:
            logging.error("超出最大尝试次数")
        
        x, y, z, r, angle = self._dobot_get_position()
        print(f"({x},{y},{z},{angle[0]-90}")
        # self._dobot_shelf_express_catch(x,y,z,angle[0]-90)

    def go_to_box(self,id: int, express_num: int):
        """运动到目标快递箱，从车斗上取快递并放入快递箱"""
        logging.info(f"前往目的地{id}")
        self._driver_set_position(*self.boxes[id]["DriverPostion"])
        self._dobot_catch_in_driver(express_num)
        self._dobot_set_position(1, *self.boxes[id]["DobotPosition"])
        self._dobot_set_suction_cup(False, False) # 释放快递
        logging.info("投放完毕")
        self._dobot_set_position(*self.dobot_default_postion)

    def go_to_box_with_list(self):
        """根据self.express_list自动确定目的地并将车斗上的快递放入快递箱"""
        if len(self.express_list) == 0:
            logging.error("self.express_list中无数据")
            return
        
        if len(self.express_list) == 2:
            express_id = self.express_list.pop()
            self.go_to_box(express_id,2)
    
        express_id = self.express_list.pop()
        self.go_to_box(express_id,1)

    def scan_qrcode(self):
        """识别二维码，将目的地ID压入站内"""
        # from PIL import Image
        # from io import BytesIO
        # from pyzbar.pyzbar import decode, ZBarSymbol
        # listener = roslibpy.Topic(ros=self.__ros,name='/usb_cam/image_correct/compressed',message_type='sensor_msgs/CompressedImage')
        # def on_recv(msg):
        #     # listener.unsubscribe()
        #     bytes = base64.b64decode(msg['data'])
        #     bytes_stream = BytesIO(bytes)
        #     image = Image.open(bytes_stream)
        #     image = image.convert('L')
        #     for t in range(0, 200, 10):
        #         arr = process_qrcode(image, 200)
        #         if arr:
        #             print(arr)
        #     # image.save('./az.jpeg')
        #     # image = Image.open('./az.jpeg')
        #     # print(decode(image))
        # listener.subscribe(on_recv)
       
        # id =
        # self.express_list.append(id)

    def run(self):
        """LEO启动入口"""
        for i in [4,5,3,6,2,7,1,]: # 0、1、2、3、4 | 5、6、7、8、9
            self._driver_set_position(*self.shelves[i]["DriverPostion"])    # 去目的地
            self._dobot_catch_shelf_with_calibration(i,True)                # 抓取上层快递
            self._dobot_catch_shelf_with_calibration(i,False)               # 抓取下层快递
            self.go_to_box_with_list()                                      # 根据self.express_list自动抵达目的地并投掷快递

leo = LEOCore()