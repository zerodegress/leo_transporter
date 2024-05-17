FROM ros:noetic
RUN apt-get update ; \
    apt-get install vim ros-noetic-tf2 ros-noetic-tf2-ros; \
    echo "source /opt/ros/noetic/setup.sh" >> /root/.bashrc

CMD ["bash"]