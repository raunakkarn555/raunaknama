import React, { useEffect, useRef, useState } from 'react';
import './GuideButton.css';
import Icon from './Icon';

const FEEDBACK_EMAIL = 'ozopal55@gmail.com';

const DESKTOP_SHORTCUTS = [
  { keys: ['Space'], what: 'Play / Pause' },
  { keys: ['N'], what: 'Next song' },
  { keys: ['P'], what: 'Previous song' },
  { keys: ['→'], what: 'Forward 5 seconds' },
  { keys: ['←'], what: 'Rewind 5 seconds' },
  { keys: ['↑'], what: 'Volume up' },
  { keys: ['↓'], what: 'Volume down' },
  { keys: ['F'], what: 'Full screen on / off' },
  { keys: ['Esc'], what: 'Close search, artist page, full view or any popup' },
];

// Extra keys that only work inside the Full view page.
const FULLVIEW_SHORTCUTS = [
  { keys: ['Space'], what: 'Play / Pause (also here)' },
  { keys: ['←', '→'], what: 'Rewind / forward 5 seconds' },
  { keys: ['Esc'], what: 'Close the Full view' },
];

// What the newer parts of the app can do (shown in the "New" tab).
const NEW_FEATURES = [
  { icon: 'expand', title: 'Full view', text: 'Tap the expand button next to the heart / mic on the player. You get a full page with the big spinning cover, the ring, all controls, a Synced lyrics button and a Close / Back button. On a phone, swipe down from the top to close it.' },
  { icon: 'sparkles', title: 'Mode: Default / Recommended', text: 'Switch from the top bar, from the menu (top of the side drawer) or from the top of the Recommended page. Default is the plain player, Recommended adds endless song shelves.' },
  { icon: 'mic2', title: 'Artists for you', text: 'A row of 12 artists on the Recommended page, new ones every visit. Tap one to open their page and all their songs. Use Shuffle (or the arrows on a laptop) to see more.' },
  { icon: 'listMusic', title: 'Playlists between songs', text: 'A few times while you scroll, a shelf of your playlists (and radio playlists) appears. Tap one to load it into the player.' },
  { icon: 'heart', title: 'Moods', text: 'Pick All, Romantic, Party, Sad, Retro 90s or Workout to get shelves only for that mood.' },
  { icon: 'moon', title: 'Back to top', text: 'On a long Recommended page a gold arrow button appears at the bottom-right. One tap takes you back up to the player.' },
  { icon: 'play', title: 'Fast start', text: 'If a song cannot be streamed fully, the app switches to the YouTube player by itself so it still plays the whole song.' },
  { icon: 'music', title: 'Music source: YouTube / JioSaavn', text: 'Choose where songs come from. The switch is in the menu (\"Music source\"), on the search page, above the player and on the Recommended page. Searches and autoplay follow the source you pick. Choose JioSaavn if you want the music to keep playing when the phone locks or the app goes to the background; YouTube mode plays through the YouTube player, which phones often pause in the background. The Full view shows which source is active.' },
  { icon: 'listMusic', title: 'Import playlist from link', text: 'Menu > Your playlists > \"Import from link\". Paste the link of a public YouTube Music / YouTube or JioSaavn playlist and tap Import. All its songs become a normal playlist of yours and open in the queue right away. It is saved only on this device (use Download backup to keep it safe).' },
  { icon: 'menu', title: 'Song options (three dots)', text: 'Tap the three-dot button on a song card or on a song in the queue / playlist. You get Add to queue, Play next, Save to playlist, Download song, Open original song and Copy song link. The info button shows song details: title, artist, album, duration, source, media ID and link, each with a copy button.' },
  { icon: 'listMusic', title: 'Up next queue', text: 'Songs you add with \"Add to queue\" or \"Play next\" wait in the Up next list in the menu. They play before anything else. Tap a song to play it now, use the remove button to take one out, or Clear to empty the list.' },
  { icon: 'download', title: 'Download song', text: 'Choose \"Download song\" in the three-dot menu. A progress percentage is shown while it prepares. On some browsers the file opens in a new tab instead; use the browser\'s save / download option there.' },
  { icon: 'mic', title: 'Lyrics script', text: 'In Lyrics, Full view and Synced lyrics, use the script switch to read the lyrics in Original, Roman, \u0926\u0947\u0935\u0928\u093e\u0917\u0930\u0940 or \u0627\u0631\u062f\u0648. Your choice is remembered.' },
  { icon: 'search', title: 'Voice search & recent searches', text: 'Tap the mic button next to the search bar and say a song or artist name (where your browser supports it). Searches you make are kept as \"Recent searches\" on the search page; tap one to search again, or use Clear all.' },
  { icon: 'headphones', title: 'Smooth crossfade', text: 'When one song ends and the next begins, the two blend together for a moment instead of a hard cut. (Not in YouTube player mode, where each song simply plays to the end.)' },
  { icon: 'download', title: 'Install the app', text: 'At the bottom of the menu you will find \"Install as app\" (on iPhone: Share > Add to Home Screen) plus Android (.apk) and Windows (.exe) downloads, with simple steps. The app then opens full screen like a normal app.' },
];

// Good to know (shown at the bottom of the "New" tab).
const GOOD_TO_KNOW = [
  'The YouTube player mode needs the screen to stay on: on some phones the music can pause when the screen locks. Keep the app open, or use the normal mode.',
  'Artist photos come from the web. If one does not load, you see the initials instead; tapping still works.',
  'Recently played songs are kept on your device for a short while only and clear themselves automatically.',
  'Switching the Music source (YouTube / JioSaavn) changes where new searches and autoplay pull songs from.',
  'Imported playlists, your own playlists and liked songs live only in this browser. Use Download backup before you clear browser data or change device.',
];

const MOBILE_TIPS = [
  { icon: 'play', title: 'Play any song', text: 'Tap a card or a song in the queue to start it. Use the big centre button to play / pause.' },
  { icon: 'skipNext', title: 'Next / Previous', text: 'Use the skip buttons under the player. Shuffle, autoplay and repeat-one sit right next to them.' },
  { icon: 'search', title: 'Search', text: 'Open search and type any song, movie or artist name. Tap an artist to see all their songs.' },
  { icon: 'heart', title: 'Like a song', text: 'Tap the heart on the player or on any card. Everything you like is saved in the menu under "Liked Songs".' },
  { icon: 'plus', title: 'Add to playlist', text: 'Tap the + / save button on any song to put it in one of your own playlists (saved on this device).' },
  { icon: 'mic', title: 'Lyrics', text: 'Tap the mic button next to the title to read lyrics for the song that is playing.' },
  { icon: 'sparkles', title: 'Synced lyrics', text: 'Open lyrics and tap "Synced view" for a full-screen karaoke view: cover on one side, lyrics moving with the song on the other. Tap any line to jump there.' },
  { icon: 'heart', title: 'Mood chips', text: 'On the Recommended page, pick Romantic, Party, Sad, Retro 90s or Workout to get songs for that mood.' },
  { icon: 'chart', title: 'Your week', text: 'Open the menu to see how long you listened this week, your top artist and most played song (stored only on this device).' },
  { icon: 'moon', title: 'Sleep timer', text: 'Falling asleep to music? Set the sleep timer and playback stops by itself.' },
  { icon: 'dice', title: 'Surprise me', text: 'Not sure what to play? One tap picks a random song for you.' },
  { icon: 'lock', title: 'Lock screen controls', text: 'Play, pause, next and previous also work from your notification shade and lock screen.' },
  { icon: 'expand', title: 'Full screen', text: 'Use the full-screen button in the top bar for an immersive view.' },
  { icon: 'sparkles', title: 'Full view page', text: 'Tap the expand button on the player for a full page with the big cover, ring, buttons and lyrics. Swipe down from the top (or tap Back / X) to close.' },
  { icon: 'radio', title: 'Mode switch', text: 'Open the menu: the Mode switch is at the top. Choose Default or Recommended any time.' },
  { icon: 'mic2', title: 'Artists & playlists', text: 'On the Recommended page, swipe the Artists row sideways and tap a playlist shelf to load it.' },
  { icon: 'music', title: 'YouTube / JioSaavn', text: 'Open the menu and pick a Music source. JioSaavn keeps playing with the screen locked; YouTube mode may pause when the phone locks.' },
  { icon: 'menu', title: 'Three-dot menu', text: 'Tap the three dots on a song for Add to queue, Play next, Save to playlist, Download and Copy link. Tap the info button there for song details.' },
  { icon: 'listMusic', title: 'Import a playlist', text: 'Menu > Import from link, then paste a public YouTube / YouTube Music / JioSaavn playlist link.' },
  { icon: 'mic', title: 'Voice search', text: 'Tap the mic next to the search bar and speak a song or artist name. Recent searches show up on the search page.' },
  { icon: 'download', title: 'Install as app', text: 'Use \"Install as app\" at the bottom of the menu (iPhone: Share > Add to Home Screen) or download the Android app from the same place.' },
];

const PLAYLIST_STEPS = [
  { title: 'Menu kholo', text: 'Top bar me menu button dabao. Side drawer khulega jisme "Your playlists" section hota hai.' },
  { title: 'New playlist banao', text: 'Drawer me "+ New playlist" dabao, naam likho aur "Create" dabao. Playlist ban gayi.' },
  { title: 'Gaana add karo', text: 'Kisi bhi gaane ke card par + (save) button dabao, ya player ke paas wala save button. List me se playlist chuno, ya wahin se "New playlist" bana lo.' },
  { title: 'YouTube / JioSaavn se playlist import karo', text: 'Menu me \"Your playlists\" ke section me \"Import from link\" dabao. YouTube Music / YouTube ya JioSaavn ki public playlist ka link paste karo aur \"Import\" dabao. Playlist ke saare gaane tumhari nayi playlist me aa jayenge aur wo turant queue me khul jayegi. Playlist public honi chahiye. Import ke waqt server sirf link padhta hai, kuch store nahi karta: playlist isi device me save hoti hai.' },
  { title: 'Up next queue', text: 'Gaane ke three-dot (⋮) menu me \"Add to queue\" ya \"Play next\" dabao. Ye gaane Up next list me jama hote hain aur baaki sab se pehle bajte hain. Menu me list se gaana hatao ya \"Clear\" dabao.' },
  { title: 'Chalao', text: 'Menu me "Your playlists" me playlist ka naam dabao. Uske saare gaane queue me khul jayenge, kisi par bhi tap karke play karo.' },
  { title: 'Gaana hatao / playlist delete karo', text: 'Playlist khuli ho to gaane ke saamne dustbin icon se gaana hat jata hai. Playlist ke naam ke saamne wale delete button se poori playlist hat jati hai.' },
  { title: 'Playlist share karo', text: 'Menu me playlist ke naam ke saamne share icon dabao. Ek link copy ho jayega (phone par share sheet khulti hai). Dost wo link kholega to "Save to my playlists" ka option aayega aur playlist uski device me save ho jayegi. "Radio playlists" ke naam ke saamne bhi wahi share icon hai: uska link kholte hi seedha wahi radio playlist khul jati hai.' },
  { title: 'Liked Songs', text: 'Heart dabane se gaana "Liked Songs" me chala jata hai (menu me milega). Dobara heart dabao to hat jata hai.' },
];

function GuideButton() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('laptop');
  const bodyRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const onBodyScroll = (e) => {
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
  };
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    setProgress(0);
  }, [tab, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="guide-fab"
        aria-label="Open guide and keyboard shortcuts"
        title="Guide & shortcuts"
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">i</span>
      </button>

      {open && (
        <div className="guide-overlay" onMouseDown={() => setOpen(false)}>
          <div
            className="guide-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="guide-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="guide-head">
              <div>
                <span className="guide-eyebrow">Raunaknama</span>
                <h2 id="guide-title" className="guide-title">How to use</h2>
              </div>
              <button type="button" className="guide-close" aria-label="Close guide" onClick={() => setOpen(false)}>
                &times;
              </button>
            </div>

            <div className="guide-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'laptop'}
                className={`guide-tab ${tab === 'laptop' ? 'is-active' : ''}`}
                onClick={() => setTab('laptop')}
              >
                <Icon name="laptop" /> Laptop
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'playlists'}
                className={`guide-tab ${tab === 'playlists' ? 'is-active' : ''}`}
                onClick={() => setTab('playlists')}
              >
                <Icon name="listMusic" /> Playlists
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'new'}
                className={`guide-tab ${tab === 'new' ? 'is-active' : ''}`}
                onClick={() => setTab('new')}
              >
                <Icon name="sparkles" /> New
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'mobile'}
                className={`guide-tab ${tab === 'mobile' ? 'is-active' : ''}`}
                onClick={() => setTab('mobile')}
              >
                <Icon name="phone" /> Mobile
              </button>
            </div>

            <div className="guide-progress" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></div>
            <div className="guide-body" ref={bodyRef} onScroll={onBodyScroll}>
              {tab === 'laptop' ? (
                <>
                  <p className="guide-intro">
                    Keyboard shortcuts work anywhere on the page (except while you are typing in a text box).
                  </p>
                  <ul className="guide-list">
                    {DESKTOP_SHORTCUTS.map((s) => (
                      <li key={s.what} className="guide-row">
                        <span className="guide-keys">
                          {s.keys.map((k) => (
                            <kbd key={k} className="guide-kbd">{k}</kbd>
                          ))}
                        </span>
                        <span className="guide-what">{s.what}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="guide-subhead">In the Full view</p>
                  <ul className="guide-list">
                    {FULLVIEW_SHORTCUTS.map((s) => (
                      <li key={s.what} className="guide-row">
                        <span className="guide-keys">
                          {s.keys.map((k) => (
                            <kbd key={k} className="guide-kbd">{k}</kbd>
                          ))}
                        </span>
                        <span className="guide-what">{s.what}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="guide-intro guide-intro--small">
                    Tip: in lyrics, "Synced view" opens full-screen karaoke lyrics (Esc to close). Menu shows "Your week" stats.<br />Tip: hover over any song card to see the heart (like) and + (add to playlist) buttons, plus the three-dot menu (Add to queue, Play next, Download, Copy link).<br />Tip: switch Music source (YouTube / JioSaavn) from the menu or the search page, and use \"Import from link\" in the menu to bring in a public playlist.
                  </p>
                </>
              ) : tab === 'playlists' ? (
                <>
                  <ol className="guide-list guide-steps">
                    {PLAYLIST_STEPS.map((st, i) => (
                      <li key={st.title} className="guide-tip">
                        <span className="guide-tip-icon guide-step-num" aria-hidden="true">{i + 1}</span>
                        <span className="guide-tip-text">
                          <strong>{st.title}</strong>
                          <span>{st.text}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="guide-note">
                    <strong>Playlists kahan save hoti hain?</strong>
                    <span>
                      Teri playlists aur liked songs sirf isi device ke isi browser me (localStorage) save hoti hain.
                      Server par kuch upload nahi hota, isliye login ki zaroorat nahi. Lekin browser ka cache / site data
                      clear karne par ya doosre phone / laptop par ye nahi dikhengi.
                    </span>
                    <span>
                      <b>Backup:</b> menu ke "Your playlists" section me "Download backup" se file save kar lo, aur kisi
                      bhi device par "Upload backup" se wapas la sakte ho. Naya phone ya laptop lene se pehle backup zaroor lo.
                    </span>
                  </div>
                </>
              ) : tab === 'new' ? (
                <>
                  <ul className="guide-list guide-list--tips">
                    {NEW_FEATURES.map((t) => (
                      <li key={t.title} className="guide-tip">
                        <span className="guide-tip-icon" aria-hidden="true"><Icon name={t.icon} size="16px" /></span>
                        <span className="guide-tip-text">
                          <strong>{t.title}</strong>
                          <span>{t.text}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="guide-note">
                    <strong>Good to know</strong>
                    {GOOD_TO_KNOW.map((g) => <span key={g}>{g}</span>)}
                  </div>
                </>
              ) : (
                <ul className="guide-list guide-list--tips">
                  {MOBILE_TIPS.map((t) => (
                    <li key={t.title} className="guide-tip">
                      <span className="guide-tip-icon" aria-hidden="true"><Icon name={t.icon} size="16px" /></span>
                      <span className="guide-tip-text">
                        <strong>{t.title}</strong>
                        <span>{t.text}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="guide-foot">
              <button type="button" className="guide-close-btn" onClick={() => setOpen(false)}>
                Close
              </button>
              <span>Suggestions or problems? Write to us:</span>
              <a
                className="guide-mail"
                href={`mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent('Raunaknama – suggestion')}`}
              >
                {FEEDBACK_EMAIL}
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default GuideButton;
