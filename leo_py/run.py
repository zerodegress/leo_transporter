import logging
from pathlib import Path
import json
import time

import yaml

from leo_core import leo

# 读取配置文件 setting.yaml
with open(Path(__file__).parent / "setting.yaml", mode="r",encoding="utf-8") as f:
    config = yaml.safe_load(f)
    #print(json.dumps(config,indent=2))

    origin = config["Origin"]
    midpoint_shelf = config["MidpointShelf"]
    midpoint_box = config["MidpointBox"]

    dobot_default_postion = config["DobotDefaultPostion"]
    dobot_scan_postion = config["DobotScanPostion"]

    shelves = config["Shelves"]
    destinations = config["Destinations"]
    shelf_aprl = config["ShelfApril"]

    #print(shelves)


def get_express(id :int):
    """运动到货架，从货架上取快递并放入车斗"""
    leo._driver_set_position(*shelves[id]["DriverPostion"])
    logging.info("到达货架，开始抓取货物")
    leo._dobot_shelf_express_catch(*shelves[id]["DobotPositionHight"])
    leo._dobot_shelf_express_catch(*shelves[id]["DobotPositionLow"])

def get_express_calibration(id: int, express_num: int):
    """运动到货架，从货架上取快递并放入车斗（校准版）"""
    logging.info(f"前往目的地{id}")
    leo._driver_set_position(*shelves[id]["DriverPostion"])
    leo._dobot_catch_in_driver(express_num)
    leo._dobot_set_position(*dobot_scan_postion) # 观察位置
    time.sleep(1)
    hight_left_tag_id, hight_right_tag_id, low_left_tag_id, low_right_tag_id = shelf_aprl[id] # 根据货架id取出tagID
    hight_left_tag = leo.apriltag_msg.get(hight_left_tag_id,{})
    hight_right_tag = leo.apriltag_msg.get(hight_right_tag_id,{})
    if hight_left_tag and hight_right_tag:
        logging.info("找到两个AprilTag")
        deviation = (hight_left_tag["y"] + hight_right_tag["y"]) * leo.APRILTAG_RATE + 5
    elif hight_left_tag or hight_right_tag:
        logging.warn("只找到一个AprilTag")
    else:
        logging.error("未找到ApirlTag")
    x,y,z,r = shelves[id]["DobotPositionHight"]
    leo._dobot_shelf_express_catch(x+deviation, y, z, r)


def go_to_des(id: int, express_num: int):
    """运动到目的地，从车斗上取快递并放入快递箱"""
    logging.info(f"前往目的地{id}")
    leo._driver_set_position(*destinations[id]["DriverPostion"])
    leo._dobot_catch_in_driver(express_num)
    leo._dobot_set_position(1, *destinations[id]["DobotPosition"])
    leo._dobot_set_suction_cup(False, False) # 释放快递
    logging.info("投放完毕")
    leo._dobot_set_position(*dobot_default_postion)
    
def ready():
    leo._driver_set_position(*origin)
    leo.init()

def run_all():
    # ready()
    leo._driver_set_position(*midpoint_shelf,-2)
    get_express(0)
    leo._driver_set_position(*midpoint_box,178)
    go_to_des(1,2)
    go_to_des(3,1)

if __name__ == "__main__":
    pass
    leo._apriltag_init()
    while True:
        print(leo.apriltag_msg)
        time.sleep(1)

    # for _ in range(0,5):
    #     leo._driver_set_position(*shelves[0]["DriverPostion"])
    #     leo._dobot_set_scan_postion() # 观察位置
    #     time.sleep(1)
    #     hight_left_tag_id, hight_right_tag_id, low_left_tag_id, low_right_tag_id = shelf_aprl[0] # 根据货架id取出tagID
    #     hight_left_tag = leo.apriltag_msg.get(hight_left_tag_id,{})
    #     hight_right_tag = leo.apriltag_msg.get(hight_right_tag_id,{})
    #     ly = hight_left_tag.get("y",0)
    #     ry = hight_right_tag.get("y",0)
    #     if ly and ry:
    #         logging.info("找到两个AprilTag")
    #         deviation = (ly + ry) * leo.APRILTAG_RATE
    #     elif hight_left_tag or hight_right_tag:
    #         logging.warn("只找到一个AprilTag")
    #         if ly
    #         deviation = ( + ) * leo.APRILTAG_RATE + 12
    #     else:
    #         logging.error("未找到ApirlTag")
    #         deviation = 0
    #     x,y,z,r = shelves[0]["DobotPositionHight"]
    #     leo._dobot_shelf_express_catch(x+deviation, y, z, r + deviation / 4) # 
    #     go_to_des(1,0)
