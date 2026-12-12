# A disposable Ubuntu machine with systemd as PID 1, for the native-smoke CI
# job (scripts/ci/native-smoke.sh): install.sh runs in it as it would on a
# real box, and its units run under systemd. Not a way to run Sentinel.
#
# Run it privileged with the host's cgroup namespace, so systemd can manage
# its units: docker run --privileged --cgroupns=host ...
FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive

# systemd and sudo (install.sh asks for sudo), plus what an operator's
# machine already has: curl, git and the CA store.
RUN apt-get update \
    && apt-get install -y --no-install-recommends systemd systemd-sysv dbus sudo ca-certificates curl git procps \
    && rm -rf /var/lib/apt/lists/*

# Nothing in here may touch the host: the container shares the runner's
# network (--network host), so NetworkManager and networkd must never start,
# and there is no console to run a getty on. Masking a unit that isn't
# installed is harmless, and keeps it from ever being installed and started.
RUN systemctl mask NetworkManager.service systemd-networkd.service systemd-resolved.service \
        systemd-timesyncd.service getty@tty1.service console-getty.service

# The installer: an ordinary account with sudo, which install.sh runs as.
RUN useradd --create-home --shell /bin/bash installer \
    && echo 'installer ALL=(ALL) NOPASSWD:ALL' >/etc/sudoers.d/installer \
    && chmod 0440 /etc/sudoers.d/installer

STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
