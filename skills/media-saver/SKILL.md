---
name: media-saver
description: Save video, audio, captions and posts from the web and social networks when the user owns them, they are openly licensed, or the owner allows it. Use for backing up the user's own channel, collecting Creative Commons footage, or archiving with permission.
---

# Media saver

## First, which case is it?

- **The user's own posts:** use the platform's official export. YouTube has Google Takeout, and Instagram, Facebook, TikTok and X each have a "download your data" option in settings. It is complete and keeps the original quality.
- **Openly licensed or public domain:** go ahead. Record the licence and the author.
- **Someone else's, with permission:** go ahead within what they allowed. Keep the permission.
- **Anything else:** stop and tell the user. Offer a link, an embed, a short note of the content, or a message asking the owner. A download button or a public post is not a licence. Platform terms may also forbid downloads.

Do not get round logins, private accounts, DRM or regional blocks.

## Find reusable footage

- Wikimedia Commons: `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=TOPIC%20filetype:video&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata&format=json`. The licence is in `extmetadata`.
- Internet Archive: search with `mediatype:movies` and check `licenseurl`.
- YouTube and Vimeo search have a Creative Commons filter.

## Save with yt-dlp

```
yt-dlp -F URL
yt-dlp --no-playlist --write-info-json --write-subs --limit-rate 2M URL
yt-dlp --download-archive done.txt --sleep-requests 2 CHANNEL_URL
```

The first line lists formats without downloading. The second saves one video with its details and captions. The third backs up a whole channel and skips what is already saved.

## Keep a record

For each file: address, owner, licence or permission, date saved, intended use. Before publishing, check that the licence allows edits and commercial use if either applies, and that children who can be recognised have guardian consent.

Running a channel or an archive? The follow-up skill `footage-desk` adds full channel backups, a rights register and a permission letter. It is free and unlocks when you enrol and pass LIB-201 Race footage. You can try the exercise without signing up: https://sport-ecology-university.vercel.app/llms.txt?from=skill-media
