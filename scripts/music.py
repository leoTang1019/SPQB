"""Render the two original, offline SPQB scores. Requires numpy and lameenc."""
from pathlib import Path
import numpy as np
import lameenc

RATE = 32000
TAU = 2 * np.pi
ART = Path(__file__).resolve().parents[1] / "art"
# D minor pentatonic. Each row is two bars, each cell half a beat.
scale = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74]
harbor = [
    "5--3 45-- 7-65 3---", "2-35 3--- 2--1 0---",
    "3--5 67-6 5--3 4-5-", "3-21 2--- 0--- ----",
    "8--7 56-7 8--- 7-65", "7-56 5--- 3--2 3---",
    "4-53 2-12 3-56 5---", "3--2 1-2- 0--- ----",
]
march = [
    "0-03 2-03 5-53 2-1-", "2-23 535- 6-53 2---",
    "3-35 6-78 7-65 3-2-", "1-23 2-10 3--- ----",
    "5-58 7-56 7-85 3-5-", "6-76 53-2 3-56 5---",
    "8-78 975- 6-53 2-3-", "5-32 1-23 0--- ----",
]

def render(combat):
    rng = np.random.default_rng(117 if combat else 83)
    beat = 60 / (116 if combat else 82)
    # Third section answers the battle melody over a lighter rhythm.
    phrases = (march + march[4:] + march[:4] + harbor) if combat else harbor + harbor[4:] + harbor[:4]
    track = np.zeros(round(RATE * beat * 8 * len(phrases)))

    def voice(pos, note, length, gain, kind="pluck"):
        t = np.arange(int(RATE * length)) / RATE
        f = 440 * 2 ** ((note - 69) / 12)
        phase = TAU * f * t
        noise = rng.standard_normal(t.size)
        if kind == "drum":
            wave = (np.sin(TAU * (f*t + 3.6*(1-np.exp(-34*t)))) +
                    .42*np.sin(phase*1.52) + .65*noise*np.exp(-80*t)) * np.exp(-8*t)
        elif kind == "flute":
            phase += .19*np.sin(TAU*5*t)*np.minimum(1,t*3) + 1.9*np.exp(-42*t)
            wave = (np.sin(phase) + .19*np.sin(2*phase) + .08*np.sin(3*phase)
                    + .024*noise) * np.minimum(1,t*15) * np.minimum(1,(length-t)*7)
        elif kind == "strings":
            wave = (.55*np.sin(phase) + .25*np.sin(phase*1.007) +
                    .2*np.sin(phase*1.997)) * np.sin(np.pi*t/length)**.75
        else:
            wave = sum(a*np.sin(phase*i*(1+.00035*i*i))*np.exp(-t*(2.6+i*.67))
                       for i,a in enumerate([0,1,.48,.26,.12,.07],start=0) if i)
            wave += .08*noise*np.exp(-95*t)
        wave *= np.minimum(1,t*370) * np.minimum(1,(length-t)*60) * gain
        start = round(pos*beat*RATE) % len(track)
        n = min(len(track)-start,len(t))
        track[start:start+n] += wave[:n]
        track[:len(t)-n] += wave[n:]

    for i, phrase in enumerate(phrases):
        base = 8*i
        drive = combat and i < 16
        for bar in range(2):
            p = base + bar*4
            root = [38,36,34,33,31,36,33,38][(2*i+bar)%8]
            voice(p,root,beat*4.6,.39,"strings")
            voice(p,root+19,beat*4.3,.17,"strings")
            for j, interval in enumerate([12,19,24,19,12,24,19,24]):
                if not drive and j in (1,4,7): continue
                voice(p+j/2,root+interval,1.25,.13 if j%2 else .22)
            if combat:
                for tick in ([0,1.5,2,3.5] if drive else [0,2]):
                    voice(p+tick,35 if tick in (0,2) else 44,.7,.51 if tick==0 else .31,"drum")
                if drive and bar and i%2:
                    for tick in [3,3.25,3.75]:
                        voice(p+tick,49,.4,.23,"drum")
        notes = phrase.replace(" ", "")
        for j,n in enumerate(notes):
            if n == "-": continue
            dur = next((k-j for k in range(j+1,16) if notes[k]!="-"),16-j)*.5
            pitch = scale[int(n)]
            pos = base+j*.5
            voice(pos,pitch,1.6,.34 if drive else .22)
            if (i%4!=3 or j<8) and (dur>=1 or i%4 in (1,2)):
                voice(pos,pitch+(12 if pitch<62 else 0),min(2,dur)*beat+.045,.236,"flute")
    dry = track.copy()
    for delay, mix in [(.089,.12),(.173,.09),(beat*.75,.13),(beat*1.5,.057)]:
        track += np.roll(dry,round(RATE*delay))*mix
    track = np.tanh(track*.16/np.sqrt(np.mean(track**2)))
    pcm = (track*31000).astype("<i2")
    enc = lameenc.Encoder()
    enc.set_in_sample_rate(RATE)
    enc.set_channels(1)
    enc.set_bit_rate(80)
    enc.set_quality(2)
    path = ART / ("march.mp3" if combat else "harbor.mp3")
    path.write_bytes(enc.encode(pcm.tobytes()) + enc.flush())
    print(path.name, round(len(track)/RATE,2), "s", path.stat().st_size, "bytes")

if __name__ == "__main__":
    render(False)
    render(True)
