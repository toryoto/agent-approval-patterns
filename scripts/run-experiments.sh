#!/bin/sh
# 鍵と残高を初期状態に戻してから、すべてのシナリオを実行する。
set -eu
cd "$(dirname "$0")/.."

trap 'docker compose --profile experiments down --volumes' EXIT

docker compose --profile experiments down --volumes
docker compose --profile experiments build
docker compose run --rm experiments
