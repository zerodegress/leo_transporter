#!/bin/bash
BASE_DIR=$(dirname "$(readlink -f "$0")")

cargo build --target=x86_64-unknown-linux-musl --release
sshpass -p eaibot scp "$BASE_DIR/target/x86_64-unknown-linux-musl/release/leorust_startup" eaibot@192.168.31.200:~/leo_transporter/