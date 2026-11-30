# Daily video plan (Couple Chaos)
Posts: Instagram Reels + TikTok, 2 videos/day at 18:30 and 21:30 (Europe/Istanbul).
Reminder to the user at 18:00 with both scripts; user sends ElevenLabs voice files.
Videos: 15-25 s, hook fully visible on frame 1, styles alternate (notebook doodle / pink cards).
Files go to branch social-media: videos/YYYY-MM-DD-a.mp4, covers/YYYY-MM-DD-a.png (raw.githubusercontent.com URLs for Metricool).
Metricool brand id 8298890 (instagram + tiktok, timezone Europe/Istanbul).

## Captions (user approved 2026-11-23)
Short, fun, curiosity-first: one punchy line + a tag/comment prompt + 4 hashtags. No research recap in the caption.
Example: "The talker vs. the silent type. Tag your duo 👀💬"

## Thumbnails (user feedback 2026-11-23)
The cover must look like a thumbnail, not a video frame: bold Space Grotesk title on the notebook page, pink highlight, small Caveat kicker, pink badge + app icon (template: /home/claude/work/d1/thumb.html). Put it as the first 0.5 s of the video too (TikTok personal ignores videoThumbnailUrl).

## Tools
- HyperFrames (heygen-com/hyperframes, Apache-2.0): HTML → MP4 with a block catalog (kinetic captions, charts, transitions). Installed by install-skills.sh; render with HYPERFRAMES_BROWSER_PATH set to the Playwright Chromium. Tested 2026-11-24 (10 s sample rendered in 29 s).

## STATUS (2026-11-30): PAUSED
Daily scripts paused by the user until the Higgsfield membership is bought; content will continue with Higgsfield AI characters (two accounts: a girl roasting drawings, and a 27–33 woman explaining relationship science; label as AI, no fake "expert" title). The 18:00 reminder is disabled.

## Voice file rule (mistake on 2026-11-27: the two voices were swapped)
From 2026-11-28 the user names the files <day>.1 (18:30 video) and <day>.2 (21:30 video), e.g. 29.1 / 29.2. Follow the name; if a name is missing or the day does not match, ask.
Match each voice file to its script before building: the user generates video 1 first, so the lower number / earlier ElevenLabs timestamp in the filename is video 1. Then confirm with the pause pattern (align.py in /home/claude/work/d5 lists speech segments; compare with the script sentence by sentence). If still unsure, ask the user which is which; never guess.

## Style rule (user feedback 2026-11-25)
Main account: notebook style only. The HyperFrames kinetic style was rejected for this account; never switch style without asking first.

## Grid rule (user feedback 2026-11-25)
Every cover uses the notebook thumbnail template (thumb.html), whatever the video style, so the Instagram grid stays uniform. Kinetic (HyperFrames) videos also start with that thumbnail for 0.5 s.

## Topic queue (from the user's 14-day plan; English, 15-25 s, verify every source first)
9. Shared fun (Aron 2000 angle) -> "Couple Chaos" tie-in (day 7)
11. Phubbing 2021 (Beukeboom & Pollmann) - only if a fresh angle (day 10)
NEXT: refill the queue with question / "try this tonight" formats (they get ~2x views): would-you-rather, red flag/green flag, "rate your partner 1-10 on…", "couples who do X…".
Skip: Gottman 69% and love languages (already made). Strip utm_source=chatgpt.com from every link.
Every post gets a cover image (videoThumbnailUrl; TikTok uses it only on Business accounts).

## Done
- 2026-11-30 (scripts sent): which one is worse (30.1, 18:30), arguments no couple has won (30.2, 21:30)
- 2026-11-29 (scripts sent): would you rather (29.1, 18:30), "you're the chaotic one if" (29.2, 21:30)
- 2026-11-28 (scripts sent): red flag / green flag (28.1, 18:30), rate your partner 1-10 (28.2, 21:30)
- 2026-11-27 (scripts sent): 3-minute phones-down game (18:30), this-or-that couples edition (21:30)
- 2026-11-26 (scripts sent): feeling understood, Gordon & Chen 2016 (18:30), partner quiz (21:30)
- 2026-11-25 (scripts sent): Gordon 2012 gratitude (18:30), rituals Garcia-Rada/Sezer/Norton (21:30)
- 2026-11-24 (scripts sent): Hall 2017 humor (18:30), Aron 1997 questions (21:30)
- 2026-11-23: demand–withdraw (18:30), Aron 2000 routine (21:30), both notebook style
- love languages (notebook), Gottman 69%, Baylor phubbing, launch teaser
