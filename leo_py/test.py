from roslibpy import Ros
from roslibpy.tf import TFClient
ros_client = Ros("127.0.0.1", 9090)

def run_tf_example():
    tfclient = TFClient(ros_client, fixed_frame="world", angular_threshold=0.01, translation_threshold=0.01)

    tfclient.subscribe("turtle2", print)

    def dispose_server():
        tfclient.dispose()

    ros_client.call_later(10, dispose_server)
    ros_client.call_later(11, ros_client.close)
    ros_client.call_later(12, ros_client.terminate)

run_tf_example()
ros_client.run_forever()