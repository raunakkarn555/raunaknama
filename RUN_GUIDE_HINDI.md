# Raunaknama: kaise chalayein (Hinglish guide)

## A. Apne PC pe (localhost)
1. Node.js 18.18+ install karo (nodejs.org se LTS).
2. Project folder mein terminal kholo aur `npm install` chalao.
3. `.env.example` ko copy karke `.env` banao aur apni Firebase/auth values bharo.
4. `npm run dev` chalao (ye `netlify dev` chalata hai).
5. Browser mein **http://localhost:8888** kholo. 5173 mat kholo, wahan backend nahi hota.
6. Menu (hamburger) -> "Music source" se YouTube ya JioSaavn chuno.

## B. Netlify pe deploy
1. Folder ko GitHub pe daalo, Netlify mein "Import project" karo (build: `npm run build`, publish: `dist`).
2. Netlify > Site settings > Environment variables mein `.env.example` wali values daalo.
3. Optional: `SAAVN_API_BASE` = apne JioSaavn API instance ka URL.
4. Deploy ke baad browser mein hard refresh karo (purana service worker hatane ke liye).

## C. Lock screen / background playback
- JioSaavn mode: seedhi CDN stream, isliye lock screen pe chalna chahiye.
- YouTube mode: Netlify ke IP pe YouTube block karta hai. Gaana YouTube player se chalta hai, jo lock screen pe ruk sakta hai.
- YouTube mode ko lock screen pe pakka chalane ke liye backend ko apne PC pe chalao, Cloudflare Tunnel se public karo,
  aur Netlify mein `VITE_API_BASE_URL` us URL pe set karke dobara deploy karo.

## D. Apna JioSaavn API instance (agar Netlify se JioSaavn search block ho)
JioSaavn kabhi-kabhi India ke bahar ke servers ko block karta hai. Tab `sumitkolhe/jiosaavn-api` ko apne Vercel pe deploy karo:
1. https://github.com/sumitkolhe/jiosaavn-api ko fork karo, Vercel mein import karo (uski `vercel.json` mein region Mumbai `bom1` pehle se set hai).
2. Deploy hone par aapko URL milega, jaise `https://meri-saavn.vercel.app`.
3. Netlify env variable set karo: `SAAVN_API_BASE` = `https://meri-saavn.vercel.app/api` (end mein `/api` zaroori hai).
4. Netlify pe dobara deploy karo.
