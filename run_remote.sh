#!/bin/bash

if [ -z "$1" ]; then
    echo 'no param!'
    exit
fi

sshpass -p eaibot ssh eaibot@192.168.31.200 "$HOME/leo_transporter/$1"