# LinguaLab AI — strona promocyjna

Statyczna strona (HTML, CSS, JS — bez builda) opowiadająca o aplikacji. Żyje w osobnym katalogu i osobnym projekcie Vercel, niezależnie od `apps/web` i `apps/api`.

- Adres: https://lingualab-landing.vercel.app
- Projekt Vercel: `lingualab-landing` (Root Directory: `apps/landing`, framework: Other)
- Przyciski „Wypróbuj za darmo” prowadzą do https://lingualab-web.vercel.app/logowanie — zmień adres w `index.html`, jeśli aplikacja dostanie własną domenę.
- Podgląd lokalny: `python3 -m http.server -d apps/landing 8080`
- Wdrożenie: z katalogu głównego repo `vercel deploy --prod` na projekcie `lingualab-landing` (tak jak pozostałe projekty).
