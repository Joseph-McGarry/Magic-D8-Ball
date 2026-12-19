import math, random, struct, wave, sys
SR = 22050
out = sys.argv[1]
def write(name, samples):
    peak = max(1e-9, max(abs(s) for s in samples))
    with wave.open(f"{out}/{name}", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1,min(1,s/peak*0.85))*32767)) for s in samples))

random.seed(8)
# Liquid slosh: low-passed noise with a moving cutoff, two surges, plus a soft glug.
n = int(SR*0.62); s=[]; lp=0.0; lp2=0.0
for i in range(n):
    t = i/SR
    surge = math.exp(-((t-0.13)/0.08)**2) + 0.75*math.exp(-((t-0.40)/0.1)**2)
    cutoff = 0.02 + 0.06*surge
    x = random.uniform(-1,1)
    lp += cutoff*(x-lp); lp2 += cutoff*(lp-lp2)
    glug = 0.35*math.sin(2*math.pi*(95+60*surge)*t)*surge
    s.append((lp2*6 + glug)*surge)
fade = int(SR*0.03)
for i in range(fade): s[-1-i] *= i/fade
write("shake.wav", s)

# Reveal: a soft low thunk as the die meets the glass, then a quiet two-note shimmer.
n = int(SR*0.9); s=[]
for i in range(n):
    t = i/SR
    thunk = math.sin(2*math.pi*(120-50*t)*t)*math.exp(-t*28)
    env = (1-math.exp(-t*60))*math.exp(-t*4.2)
    bell = env*(0.5*math.sin(2*math.pi*523.25*t) + 0.32*math.sin(2*math.pi*783.99*t) + 0.12*math.sin(2*math.pi*1567.98*t)*math.exp(-t*8))
    delayed = 0
    if t > 0.09:
        t2 = t-0.09
        delayed = 0.35*(1-math.exp(-t2*60))*math.exp(-t2*5)*math.sin(2*math.pi*1046.5*t2)
    s.append(0.9*thunk + 0.55*bell + delayed)
for i in range(fade): s[-1-i] *= i/fade
write("reveal.wav", s)
