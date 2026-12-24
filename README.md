# RedLine

Mobilní webová aplikace na tréninky: import plánů z Excelu, tvorba tréninků přímo v aplikaci a odškrtávání sérií.
Je to čisté HTML, CSS a JavaScript. Nic se neinstaluje ani nesestavuje.

## Spuštění ve VS Code

1. Nainstaluj [VS Code](https://code.visualstudio.com/) a [Git](https://git-scm.com/downloads).
2. Ve VS Code zvol **File > Open Folder** a otevři tuto složku.
3. VS Code nabídne doporučené rozšíření **Live Server**. Nainstaluj ho.
4. Klikni pravým tlačítkem na `index.html` a zvol **Open with Live Server**.

Po každém uložení souboru se stránka sama obnoví. Dvojklik na `index.html` nestačí, prohlížeč takto moduly nenačte.

## Nahrání na GitHub

1. Vlevo ve VS Code otevři **Source Control** a klikni na **Publish to GitHub**.
2. Přihlas se a vyber, jestli má být repozitář veřejný, nebo soukromý.

Další změny: v **Source Control** napiš krátký popis, klikni na **Commit** a pak na **Sync Changes**.

## Zveřejnění přes GitHub Pages

Na GitHubu v repozitáři: **Settings > Pages > Deploy from a branch**, větev `main`, složka `/ (root)`, **Save**.
Za chvíli se tam objeví adresa aplikace. S bezplatným účtem to funguje jen u veřejného repozitáře.

## Účty a synchronizace (Supabase)

V `js/config.js` už je vyplněný projekt RedLine, takže krok 4 je hotový. S prázdnými hodnotami aplikace běží bez účtů a ukládá jen do prohlížeče.

1. Na [supabase.com](https://supabase.com) si založ účet a nový projekt (region vyber v Evropě).
2. V projektu otevři **SQL Editor**, vlož celý obsah `supabase/schema.sql` a dej **Run**. Spouští se jen jednou.
3. V **Authentication** otevři nastavení přihlášení e-mailem (**Email**) a vypni **Confirm email**.
   Supabase bez vlastního odesílatele posílá e-maily jen členům projektu, ostatní by se nedostali dovnitř.
4. Klikni na **Connect** a do `js/config.js` zkopíruj **Project URL** a **publishable key** (`sb_publishable_...`).
   Obojí může být veřejné. Klíč `sb_secret_...` do aplikace nikdy nedávej.
5. Změnu nahraj na GitHub (Commit a Sync Changes).
6. V aplikaci si vytvoř účet. Pak v SQL Editoru spusť `supabase/make-admin.sql` se svým e-mailem, tím se staneš adminem.

### Kdo co vidí

| Role | Práva |
| --- | --- |
| Uživatel | Jen svoje tréninky a odcvičené série |
| Trenér | Navíc lidé, kteří přijali jeho pozvánku. Může jim tréninky přidávat a měnit |
| Admin | Tréninky všech, jen ke čtení |

Trenérem se stane každý, čí pozvánku někdo přijme: tlačítko s osobou vpravo nahoře > **Add workouts for someone else**.
Člověk může trenéra na stejném místě kdykoli odebrat. Práva hlídá přímo databáze, ne jen vzhled aplikace.

### Na co myslet

- Zapomenuté heslo si uživatel zatím sám neobnoví. Je k tomu potřeba vlastní odesílání e-mailů (SMTP) a obrazovka v aplikaci.
- Bezplatný projekt Supabase se při malém provozu po 7 dnech pozastaví. Data zůstanou, obnovíš ho v Supabase.
- Data z verze v Claude se sem sama nepřenesou. Plány znovu importuj z Excelu.

## Co je kde

| Soubor | Obsah |
| --- | --- |
| `index.html` | Všechny obrazovky |
| `css/style.css` | Vzhled, barvy jsou nahoře v `:root` |
| `js/main.js` | Start aplikace a přepínání obrazovek |
| `js/workouts.js` | Seznam tréninků a červené + |
| `js/import.js` | Nahrání souboru z Excelu |
| `js/plan-parser.js` | Čtení plánu: dny, části, cviky |
| `js/builder.js` | Tvorba a úprava tréninku |
| `js/detail.js` | Výběr dne, cviky a odškrtávání sérií |
| `js/session.js` | Ukládání dnešních sérií, vah a opakování |
| `js/people.js` | Přepínání osob, pozvánky a odhlášení |
| `js/auth.js` | Přihlášení a založení účtu |
| `js/store.js` | Tréninky a osoby v paměti a v zařízení |
| `js/remote.js` | Komunikace se Supabase |
| `js/config.js` | Adresa a klíč Supabase |
| `supabase/schema.sql` | Databáze a přístupová práva |
| `supabase/make-admin.sql` | Přidání admina |

Poznámky a jídlo jsou zatím jen prázdné obrazovky.
