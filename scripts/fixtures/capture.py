#!/usr/bin/env python3
# V4L2 frame capture via read() I/O (no mmap): S_FMT then os.read.
# usage: capture.py /dev/videoN <fourcc> <out.png> [width] [height]
import fcntl, os, struct, sys

VIDIOC_S_FMT = 0xC0D05605

def fourcc(s):
    return struct.unpack("<I", s.encode())[0]

def main():
    dev, fcc, out = sys.argv[1], sys.argv[2], sys.argv[3]
    w = int(sys.argv[4]) if len(sys.argv) > 4 else 640
    h = int(sys.argv[5]) if len(sys.argv) > 5 else 480
    fd = os.open(dev, os.O_RDONLY)
    buf = bytearray(208)
    struct.pack_into("I", buf, 0, 1)              # VIDEO_CAPTURE
    struct.pack_into("III", buf, 4, w, h, fourcc(fcc))
    fcntl.ioctl(fd, VIDIOC_S_FMT, buf)
    rw, rh = struct.unpack_from("II", buf, 4)
    pix = struct.unpack_from("I", buf, 12)[0]
    sizeimage = struct.unpack_from("I", buf, 24)[0]
    pix_s = struct.pack("<I", pix).decode("latin1").strip("\0")
    print(f"{dev}: {rw}x{rh} {pix_s} sizeimage={sizeimage}")
    frame = None
    for _ in range(8):
        chunk = os.read(fd, sizeimage)
        if chunk and len(chunk) > 1000:
            frame = chunk
    os.close(fd)
    if not frame:
        print("no frames captured"); sys.exit(1)
    with open(out + ".raw", "wb") as f:
        f.write(frame)
    print(f"captured {len(frame)} bytes -> {out}.raw")
    from PIL import Image
    import io
    ok = False
    if pix_s in ("MJPG", "MJPEG"):
        try:
            img = Image.open(io.BytesIO(frame)); img.save(out); ok = True
        except Exception as e:
            print("mjpeg decode failed:", e)
    elif pix_s in ("Y16 ", "GREY", "Y12 "):
        try:
            img = Image.frombytes("I;16", (rw, rh), frame[: rw * rh * 2]); img.save(out); ok = True
        except Exception as e:
            print("y16 decode failed:", e)
    elif pix_s == "YUYV":
        try:
            img = Image.frombytes("YCbCr", (rw, rh), frame[: rw * rh * 2], "raw", "YUYV"); img.save(out); ok = True
        except Exception as e:
            print("yuyv decode failed:", e)
    print("decoded:", ok, "->", out if ok else f"{out}.raw only")

main()
