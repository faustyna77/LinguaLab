---
project_id: lingualab-ai
status: blocked
provider: Vercel
url: null
revision: null
updated: 2026-12-18
---
## Prepared target
Repo: https://github.com/faustyna77/LinguaLab, lokalna gałąź master.
Dwa projekty Vercel: apps/web (Next.js) i apps/api (FastAPI/Python 3.13).
Zewnętrzne dane: Neon PostgreSQL i Neon Auth; Qdrant; prywatny bucket Cloudflare R2.
Wersja testowa, docelowo Cloudflare. Nie opublikowano zmian ani nie wykonano push.
## Missing configuration
Konto i projekty Vercel; branch/baza i endpoint Auth Neon; endpoint/API key Qdrant;
endpoint/bucket i ograniczone klucze R2; konfiguracja wybranego dostawcy AI. Brak tych zmiennych w środowisku
oraz brak lokalnego powiązania .vercel/project.json potwierdzono bez odczytywania wartości sekretów.
Budżet: maksymalnie 20 PLN/miesiąc, preferowane 0 PLN. Region wymaga ustalenia.
## Action after connection
Przedstawić konkretne projekty/region/plan/repo/branch i oczekiwane adresy do potwierdzenia.
Następnie migracje testowej bazy, zmienne, trusted origins Neon/R2, publikacja,
zewnętrzny test logowania i przepływu ćwiczenia. Do tego czasu brak deployment.md ze statusem deployed.
## Secret handling
Żadnych kluczy w czacie. Po ustaleniu projektów użyć integracji lub prywatnej karty hosta.

## Informacje użytkownika o usługach
Użytkownik potwierdził konta Vercel i Neon, bez wskazania istniejących projektów.
Nie ma jeszcze klastra Qdrant ani bucketa R2. Konta Cloudflare i Qdrant Cloud są potwierdzone przez użytkownika. Nie utworzono żadnych zewnętrznych zasobów.
Plan przygotowania: podłączyć konta i sprawdzić ich plany/wykorzystanie limitów, odczytać istniejące projekty
Vercel/Neon, wybrać najmniejsze zasoby testowe Qdrant oraz prywatny bucket R2,
następnie przedstawić konkretne zasoby i warunki do zatwierdzenia.

## Wariant AI bez OpenAI
Preferowany bezpłatny test: Workers AI na Workers Free; tekst, embeddingi i audio
obsługiwane przez adapter Cloudflare. Nie wykonano żadnych rzeczywistych wywołań.
Przed publikacją potwierdzić plan Free i brak płatnego fallbacku; R2 nadal wymaga
sprawdzenia rachunku i limitów. Together jest opcją zgodną z OpenAI, ale wymaga
zakupu kredytów i nie został wybrany jako domyślny darmowy dostawca.
