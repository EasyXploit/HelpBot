#!/bin/sh
# Installs ttyd, which shows the console of the bot in a web browser (used by the image and by the development container)
# It is downloaded from its releases, as it is not available in Debian Bookworm, and its checksum is verified
set -e

TTYD_VERSION=1.7.7

# Uses the architecture the image is built for, or the one of this system
ARCH="${TARGETARCH:-$(dpkg --print-architecture)}"
case "$ARCH" in
    amd64) TTYD_FILE=ttyd.x86_64; TTYD_SHA256=8a217c968aba172e0dbf3f34447218dc015bc4d5e59bf51db2f2cd12b7be4f55 ;;
    arm64) TTYD_FILE=ttyd.aarch64; TTYD_SHA256=b38acadd89d1d396a0f5649aa52c539edbad07f4bc7348b27b4f4b7219dd4165 ;;
    *) echo "The web console is not available for the $ARCH architecture"; exit 1 ;;
esac

# Downloads it with Node.js (included in the image, unlike curl and wget)
node -e "fetch(process.argv[1]).then(response => { if (!response.ok) throw new Error('HTTP ' + response.status); return response.arrayBuffer(); }).then(body => require('fs').writeFileSync('/usr/local/bin/ttyd', Buffer.from(body)))" "https://github.com/tsl0922/ttyd/releases/download/${TTYD_VERSION}/${TTYD_FILE}"

# Verifies its checksum, and removes it if it does not match
if ! echo "${TTYD_SHA256}  /usr/local/bin/ttyd" | sha256sum -c - >/dev/null; then
    rm -f /usr/local/bin/ttyd
    echo "The checksum of ttyd does not match"
    exit 1
fi

chmod 755 /usr/local/bin/ttyd
