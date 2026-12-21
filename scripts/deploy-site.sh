#!/usr/bin/env bash
set -euo pipefail

target="$USERNAME@$HOST"
root=/var/www/PersonalPage
site=https://lucencia.daedalustech.cn
options=(-o BatchMode=yes -o ConnectTimeout=20 -o ServerAliveInterval=30 -o ServerAliveCountMax=6)
if [[ -n "$SSH_KNOWN_HOSTS" ]]; then
    printf '%s\n' "$SSH_KNOWN_HOSTS" > "$RUNNER_TEMP/known_hosts"
    options+=(-o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$RUNNER_TEMP/known_hosts")
else
    options+=(-o StrictHostKeyChecking=accept-new)
fi
remote() {
    ssh "${options[@]}" "$target" "$@"
}
stage="$(remote 'mktemp -d /tmp/lucencia-site.XXXXXXXXXX')"
[[ "$stage" =~ ^/tmp/lucencia-site[.][a-zA-Z0-9]{10}$ ]]
cleanup_site_stage() {
    remote "rm -rf -- '$stage'" || true
}
trap cleanup_site_stage EXIT
tar -czf "$RUNNER_TEMP/site.tgz" dist scripts/publish_site.py
for attempt in 1 2 3; do
    if scp "${options[@]}" "$RUNNER_TEMP/site.tgz" "$target:$stage/"; then break; fi
    if [[ $attempt == 3 ]]; then exit 1; fi
done
sha="$(sha256sum "$RUNNER_TEMP/site.tgz" | cut -d ' ' -f 1)"
remote "set -e; cd '$stage'; echo '$sha  site.tgz' | sha256sum -c -; tar -xzf site.tgz; python3 scripts/publish_site.py install '$root'"
check_site() {
    local asset
    asset="$(find dist/assets -type f -name 'index-*.js' | head -n 1)"
    [[ -n "$asset" ]] || return 1
    for file in index.html "${asset#dist/}" download/index.html pricing/index.html guide/index.html; do
        curl -fsS --max-time 45 --connect-timeout 10 --retry 3 --retry-all-errors \
            -H 'Cache-Control: no-cache' "$site/$file?build=$GITHUB_RUN_ID" -o "$RUNNER_TEMP/checked" || return 1
        cmp "dist/$file" "$RUNNER_TEMP/checked" || return 1
        echo "Verified $file"
    done
}
if ! check_site; then
    echo 'Public verification failed. Restoring previous site files.'
    remote "cd '$stage' && python3 scripts/publish_site.py restore '$root'"
    exit 1
fi
