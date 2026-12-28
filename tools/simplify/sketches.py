"""Simple layout sketches of the page each app is known for (27 Dec 2026), drawn here from how the page is described in public.
They show the order of things only. They are not copies of any app's screen, colours, icons or words."""
import html

W, H = 230, 498
INK, SOFT, FILL, ACC = '#c9d9d4', '#5f7772', '#16302c', '#5f9fb8'


def t(x, y, s, size=11, fill=INK, a='start', w=400):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" text-anchor="{a}" font-weight="{w}">{html.escape(s)}</text>'


def box(x, y, w, h, fill=FILL, r=10, stroke='none'):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}"/>'


def draw(name, parts):
    """parts: list of (kind, words). Each kind takes a set height and they are stacked from the top."""
    y, o = 40, []
    for kind, s in parts:
        if kind == 'title':
            o.append(t(16, y + 14, s, 16, w=700)); y += 32
        elif kind == 'text':
            o.append(t(16, y + 10, s, 11, SOFT)); y += 22
        elif kind == 'button':
            o += [box(16, y, 198, 38, ACC, 12), t(115, y + 24, s, 12.5, '#04120f', 'middle', 700)]; y += 50
        elif kind == 'quiet':
            o += [box(16, y, 198, 32, 'none', 10, SOFT), t(115, y + 20, s, 11.5, INK, 'middle')]; y += 42
        elif kind == 'card':
            o += [box(16, y, 198, 62), t(28, y + 25, s, 12, w=600), box(28, y + 38, 130, 6, SOFT, 3)]; y += 74
        elif kind == 'row':
            o += [box(16, y, 198, 34, FILL, 8), t(28, y + 21, s, 11.5)]; y += 41
        elif kind == 'three':
            for i, x in enumerate(s.split('|')):
                o += [box(16 + i * 68, y, 62, 56), t(47 + i * 68, y + 27, '––', 15, INK, 'middle', 700), t(47 + i * 68, y + 45, x, 9, SOFT, 'middle')]
            y += 68
        elif kind == 'big':
            o += [t(115, y + 48, s, 34, INK, 'middle', 700)]; y += 70
        elif kind == 'chart':
            o += [box(16, y, 198, 92), f'<polyline points="28,{y+66} 62,{y+54} 96,{y+60} 130,{y+38} 164,{y+44} 202,{y+26}" fill="none" stroke="{ACC}" stroke-width="3"/>', t(28, y + 20, s, 11, SOFT)]; y += 104
        elif kind == 'bars':
            o += [box(16, y, 198, 82), t(28, y + 18, s, 11, SOFT)] + [box(30 + i * 26, y + 72 - h, 14, h, ACC, 3) for i, h in enumerate((22, 34, 28, 42, 30, 38, 26))]; y += 94
        elif kind == 'week':
            o += [box(16 + i * 28.6, y, 25, 38, ACC if i in (1, 4) else FILL, 7) for i in range(7)] + [t(16, y + 54, s, 10, SOFT)]; y += 68
        elif kind == 'circle':
            o += [f'<circle cx="115" cy="{y+58}" r="50" fill="none" stroke="{SOFT}" stroke-width="9"/><path d="M115 {y+8} a50 50 0 0 1 48 36" fill="none" stroke="{ACC}" stroke-width="9"/>', t(115, y + 62, s, 12, INK, 'middle', 600)]; y += 128
        elif kind == 'video':
            o += [box(16, y, 198, 128), f'<path d="M106 {y+50} l22 14 l-22 14 z" fill="{INK}"/>', t(115, y + 112, s, 11, SOFT, 'middle')]; y += 140
        elif kind == 'two':
            a, b = s.split('|')
            o += [box(16, y, 95, 118), box(119, y, 95, 118), t(63, y + 104, a, 10.5, INK, 'middle'), t(166, y + 104, b, 10.5, INK, 'middle')]; y += 130
        elif kind == 'mine':
            o += [box(74, y, 140, 34, ACC, 12), t(144, y + 21, s, 10.5, '#04120f', 'middle', 600)]; y += 43
        elif kind == 'theirs':
            o += [box(16, y, 168, 48, FILL, 12), t(28, y + 21, s, 10.5), box(28, y + 31, 110, 5, SOFT, 3)]; y += 57
        elif kind == 'chips':
            x = 16
            for c in s.split('|'):
                w = 14 + 6.3 * len(c); o += [box(x, y, w, 26, 'none', 13, SOFT), t(x + w / 2, y + 17, c, 10, INK, 'middle')]; x += w + 6
            y += 38
    if y > H - 8:
        raise ValueError(f'{name}: sketch is too tall ({y})')
    return f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="Sketch of the layout: {html.escape(name)}" xmlns="http://www.w3.org/2000/svg" font-family="-apple-system,system-ui,sans-serif"><rect x="1" y="1" width="{W-2}" height="{H-2}" rx="24" fill="#0a1716" stroke="{SOFT}" stroke-dasharray="5 5"/>{t(115, 24, "Sketch of the layout", 10, SOFT, "middle")}{"".join(o)}</svg>'


SK = {
    'Sign-up': [('title', 'What is your goal?'), ('row', 'Choice 1'), ('row', 'Choice 2'), ('row', 'Choice 3'), ('button', 'Continue'), ('text', 'Then a first lesson,'), ('text', 'before any account')],
    'Home': [('three', 'Sleep|Ready|Active'), ('card', 'One highlight for now'), ('text', 'It changes with the time of day'), ('chart', 'Today')],
    'Training': [('title', 'Workout'), ('button', 'Start empty workout'), ('text', 'Routines'), ('card', 'Routine 1'), ('card', 'Routine 2'), ('quiet', 'New routine')],
    'Workout': [('title', 'Exercise'), ('text', 'Set   Last time   kg   Reps   ✓'), ('row', '1     40 × 10     40    10    ✓'), ('row', '2     40 × 10     40    10    ✓'), ('row', '3     40 × 9       40    –'), ('quiet', 'Add set'), ('text', 'The rest timer starts by itself')],
    'After a workout': [('title', 'Workout saved'), ('three', 'Time|Volume|Sets'), ('card', 'New records'), ('button', 'Share'), ('quiet', 'Done')],
    'Nutrition': [('week', 'This week'), ('three', 'Energy|Protein|Carbs'), ('row', 'Breakfast'), ('row', 'Lunch'), ('row', 'Dinner'), ('button', '+  Add to plate')],
    'Longevity': [('chips', 'Today|Vitals|My health'), ('chart', 'Reading in your usual band'), ('row', 'Heart health'), ('row', 'Stress over time'), ('row', 'Sleep health')],
    'Sleep': [('big', '––'), ('text', 'Sleep score, from seven parts'), ('row', 'Total sleep'), ('row', 'Efficiency'), ('bars', 'Sleep debt, two weeks'), ('card', 'Bedtime tonight')],
    'Cycle': [('circle', 'Day ––'), ('text', 'One picture of the cycle'), ('button', 'Log today'), ('row', 'Calendar'), ('row', 'Analysis')],
    'Blood results': [('title', 'Your results'), ('three', 'In range|Out|Improving'), ('row', 'Heart'), ('row', 'Metabolic'), ('row', 'Hormones'), ('card', 'Notes from a clinician')],
    'Fitness Age': [('big', '––'), ('text', 'Your fitness age'), ('row', 'Age you could reach'), ('card', 'Steps to get there'), ('chart', 'Pace, updated weekly')],
    'Mind': [('title', 'How are you feeling?'), ('two', 'High energy|Low energy'), ('chips', 'Calm|Tense|Tired|Happy'), ('card', 'A one-minute exercise')],
    'Calm': [('title', 'Good evening'), ('card', 'For this time of day'), ('card', 'Wind down'), ('chips', 'Meditate|Sleep|Move'), ('text', 'The library is one tab away')],
    'Brain and mood': [('title', "Today's training"), ('row', 'Game 1'), ('row', 'Game 2'), ('row', 'Game 3'), ('button', 'Start'), ('text', 'One after another, then'), ('text', 'one finish screen')],
    'Quran memory': [('title', 'Page'), ('text', 'The words are hidden'), ('row', '––––  ––  –––––'), ('row', '–––  ––––––  ––'), ('text', 'Each word shows as you recite'), ('button', 'Listening'), ('row', 'Mistakes marked')],
    'Rehab': [('title', "Today's session"), ('video', 'Exercise 1 of 6'), ('big', '0:30'), ('text', 'It counts for you, then moves on'), ('button', 'Start')],
    'Performance Lab': [('title', 'Tests'), ('row', 'Jump height'), ('row', 'Sprint'), ('row', 'Change of direction'), ('video', 'Film with the phone'), ('quiet', 'Results')],
    'Running and gym': [('title', 'Your plan'), ('week', 'Drag a run to another day'), ('card', 'Easy run'), ('card', 'Long run'), ('quiet', 'Realign my plan'), ('quiet', 'Not feeling 100%')],
    'HYROX': [('title', 'Race simulation'), ('row', 'Run 1             –:––'), ('row', 'SkiErg            –:––'), ('row', 'Run 2             –:––'), ('row', 'Sled push         –:––'), ('chart', 'Predicted time (paid)')],
    'Posture and body fat': [('title', 'Compare'), ('two', 'Earlier date|Later date'), ('row', 'Head'), ('row', 'Shoulders'), ('row', 'Hips'), ('button', 'Export report')],
    'Body': [('big', '––.– kg'), ('chart', 'Weight, smoothed'), ('row', 'Muscle'), ('row', 'Fat'), ('text', 'Arms, legs and trunk need'), ('text', 'their own scale')],
    'Gut': [('title', 'Diary'), ('chips', 'Food|Symptoms|Stress'), ('row', 'Lunch'), ('row', 'Bloating'), ('two', 'Best days|Worst days')],
    'Eyes and ears': [('title', 'Hearing test'), ('text', 'About five minutes, with'), ('text', 'their earphones'), ('button', 'Start'), ('two', 'Left ear|Right ear'), ('card', 'What to do next')],
    'Genes and family': [('title', 'Report'), ('card', 'Summary first'), ('row', 'Other causes'), ('row', 'What to do next'), ('title', 'Family history'), ('quiet', 'Download for a doctor')],
    'Week in review': [('title', 'Your week'), ('three', 'Sleep|Activity|Ready'), ('bars', 'Seven days'), ('card', 'What stood out'), ('button', 'Export PDF')],
    'Talk to Muhammad': [('title', 'Coach'), ('chips', 'My sleep|Train today?'), ('mine', 'How did I sleep?'), ('theirs', 'Answer from your data'), ('chart', 'A chart in the answer')],
    'Leaderboard': [('title', 'Segment'), ('row', '1    –––––        –:––'), ('row', '2    –––––        –:––'), ('row', '3    You              –:––'), ('chips', 'Clubs|Challenges'), ('text', 'Your privacy setting decides')],
    'Me': [('title', 'You'), ('row', 'Progress'), ('row', 'Metrics'), ('row', 'Photos'), ('row', 'Settings'), ('text', 'Only the sections that apply')],
}


def sketch(name):
    return draw(name, SK[name])
