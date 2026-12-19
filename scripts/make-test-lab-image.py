# make-test-lab-image.py — generate a realistic English lab report image for OCR testing
from PIL import Image, ImageDraw, ImageFont

W, H = 1240, 900
img = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(img)
f_big = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 34)
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 26)

d.text((W//2-180, 30), "SALAAM LABORATORY", font=f_big, fill=(20, 20, 80))
d.text((W//2-120, 80), "Blood Test Report", font=f, fill=(60, 60, 60))
d.text((80, 130), "Patient: Ali Ahmadi    Age/Sex: 42/M", font=f, fill=(0, 0, 0))

rows = [
    ("Test", "Result", "Unit", "Reference Range"),
    ("WBC", "11.5", "10^3/uL", "4.0 - 10.0"),
    ("RBC", "5.1", "10^6/uL", "4.5 - 5.9"),
    ("HGB", "9.6", "g/dL", "13.0 - 17.0"),
    ("HCT", "35.0", "%", "40.0 - 50.0"),
    ("PLT", "380", "10^3/uL", "150 - 450"),
    ("FBS", "132", "mg/dL", "70 - 100"),
    ("BUN", "22", "mg/dL", "15 - 45"),
    ("Cr", "1.1", "mg/dL", "0.6 - 1.3"),
    ("TG", "245", "mg/dL", "0 - 150"),
    ("Chol", "215", "mg/dL", "0 - 200"),
    ("ALT", "58", "U/L", "5 - 40"),
    ("TSH", "3.2", "mIU/L", "0.4 - 4.5"),
]
y = 190
x0, x1, x2, x3 = 80, 500, 700, 880
for i, (t, r, u, rng) in enumerate(rows):
    d.text((x0, y), t, font=f, fill=(0, 0, 0) if i else (0, 0, 120))
    d.text((x1, y), r, font=f, fill=(180, 0, 0) if (i and i not in (2, 5, 7, 10, 12)) else (0, 0, 0))
    d.text((x2, y), u, font=f, fill=(0, 0, 0))
    d.text((x3, y), rng, font=f, fill=(0, 0, 0))
    y += 52
d.text((80, y + 10), "Ref: Dr. M. Karimi  -  Lab Dr247", font=f, fill=(100, 100, 100))
img.save("/tmp/lab-test.png")
print("saved /tmp/lab-test.png")
