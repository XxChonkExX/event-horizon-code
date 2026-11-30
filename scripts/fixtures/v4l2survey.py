#!/usr/bin/env python3
# V4L2 format survey without v4l2-utils: raw ioctls via fcntl.
# VIDIOC_QUERYCAP=0x80685600, VIDIOC_ENUM_FMT=0xc0405602 (32-bit compat fine on x86_64)
import fcntl, glob, struct, sys

def query_caps(fd):
    # struct v4l2_capability: driver[16] card[32] bus_info[32] version caps device_caps = 92 bytes
    buf = bytearray(104)
    try:
        fcntl.ioctl(fd, 0x80685600, buf)
    except OSError:
        return None
    driver = bytes(buf[0:16]).decode().strip("\0")
    card = bytes(buf[16:48]).decode().strip("\0")
    caps = struct.unpack_from("I", buf, 84)[0]
    dev_caps = struct.unpack_from("I", buf, 88)[0]
    return driver, card, dev_caps or caps

def enum_fmt(fd, buf_type):
    out = []
    for i in range(40):
        # struct v4l2_fmtdesc: index, type, flags, description[32], pixelformat, mbus_code, reserved
        buf = bytearray(64)
        struct.pack_into("II", buf, 0, i, buf_type)
        try:
            fcntl.ioctl(fd, 0xc0405602, buf)
        except OSError:
            break
        idx, typ = struct.unpack_from("II", buf, 0)
        desc = bytes(buf[8:40]).decode().strip("\0")
        pix = bytes(buf[40:44])
        pix_s = pix.decode("latin1").strip("\0")
        out.append(f"{pix_s} ({desc})")
    return out

for path in sorted(glob.glob("/dev/video*")):
    try:
        fd = open(path, "rb", buffering=0)
    except PermissionError:
        print(f"{path}: permission denied"); continue
    caps = query_caps(fd.fileno())
    if not caps:
        print(f"{path}: ioctl failed"); fd.close(); continue
    driver, card, c = caps
    is_cap = bool(c & 0x1)
    is_out = bool(c & 0x2)
    kinds = []
    if is_cap: kinds.append("capture")
    if is_out: kinds.append("output")
    # device-caps (bits 32+) matter for multi-node UVC; 0x04000000 = video capture via this node
    fmts = enum_fmt(fd.fileno(), 1) if is_cap else []  # V4L2_BUF_TYPE_VIDEO_CAPTURE=1
    print(f"{path} [{card}] ({','.join(kinds) or '?'})")
    for f in fmts:
        print(f"    {f}")
    fd.close()
