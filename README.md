# Session Hero — Pianificatore della Sessione d'Esami (UNIMORE)

Applicazione web full-stack sviluppata con **Flask** e **SQLAlchemy** per il corso di **Tecnologie Web** presso l'Università degli Studi di Modena e Reggio Emilia (UNIMORE). Il sistema assiste lo studente nella pianificazione strategica degli appelli, combinando controllo automatico dei conflitti, monitoraggio delle scadenze Esse3, calcolo del ritmo di studio e geolocalizzazione delle sedi universitarie.

---

## 1. Obiettivo e Problema Risolto

Durante la preparazione di una sessione universitaria, lo studente deve coordinare informazioni frammentate su più canali (calendario appelli, scadenze di iscrizione su Esse3, avanzamento dello studio, aule dislocate su più poli e impegni personali). La gestione manuale comporta rischi concreti: sovrapposizione di esami troppo ravvicinati, dimenticanza delle finestre di prenotazione su Esse3 e stime irrealistiche sul carico di studio giornaliero.

**Session Hero** risolve questo problema di dominio aggregando tutte le variabili in un'unica dashboard interattiva:

- **Autenticazione Istituzionale (Google OAuth 2.0)** — Accesso tramite account Google con validazione lato server riservata al dominio `@studenti.unimore.it`.
- **Rilevamento automatico dei conflitti** — Segnala in tempo reale se due appelli selezionati distano meno di **48 ore** oppure se sono stati selezionati più appelli della **stessa materia**.
- **Calcolo del ritmo di studio (`pagine/giorno`)** — Stima dinamicamente il carico giornaliero necessario in base alle pagine rimanenti e ai giorni mancanti alla data dell'appello.
- **Monitoraggio scadenze Esse3 & Notifiche Browser** — Evidenzia gli appelli in scadenza nella finestra critica **0–2 giorni** e invia promemoria desktop nativi tramite **Web Notifications API**.
- **Calendario mensile unificato** — Aggrega appelli disponibili, appelli selezionati, conflitti, scadenze Esse3 e impegni personali con una codifica cromatica coerente.
- **Mappa interattiva delle sedi UNIMORE** — Visualizza i poli didattici (es. DIEF, FIM) su mappa con dettaglio degli appelli associati e collegamento diretto alle indicazioni stradali.
- **Riepilogo carriera e profilazione** — Dashboard analitica con avanzamento CFU, distribuzione del carico e reset controllato dei dati di sessione.

---

## 2. Architettura e Scelte Tecnologiche

L'applicazione adotta un'architettura **Client-Server** basata sul pattern **MVT (Model-View-Template)** con aggiornamenti asincroni lato client per evitare ricaricamenti completi dell'interfaccia.

### Stack Tecnologico

| Livello | Tecnologie / Librerie | Motivazione della scelta |
|---|---|---|
| **Backend** | Python 3, Flask | Leggerezza, modularità e chiarezza nella separazione tra routing (`routes.py`), logica di dominio (`planner.py`) e persistenza (`database.py`, `my_db.py`). |
| **Database & ORM** | SQLite, Flask-SQLAlchemy | Database relazionale embedded a zero configurazione, immediata portabilità del progetto e integrità referenziale tra utenti, appelli e impegni personali. |
| **Autenticazione** | Google OAuth 2.0 (`Authlib` / `python-dotenv`) | Delega sicura dell'autenticazione a Google Cloud senza gestire password in chiaro, abbinata al filtro sul dominio `@studenti.unimore.it`. |
| **Frontend** | HTML5, CSS3, Jinja2, JavaScript (ES6+) | Interfaccia responsive con aggiornamento parziale del DOM (`fetch` + `DOMParser`) per mantenere fluidità e posizione di scroll senza duplicare la logica backend. |
| **Moduli integrati in autonomia** | Leaflet.js + OpenStreetMap, Web Notifications API, Flatpickr | Cartografia interattiva delle sedi, promemoria desktop nativi per le scadenze Esse3 e selettori data localizzati (`GG/MM/AAAA`) compatibili con lo standard ISO (`YYYY-MM-DD`). |

### Struttura del Progetto

```text
Session Hero/
├── app/
│   ├── utils/
│   │   └── planner.py     # Algoritmi di controllo conflitti (< 48h), ritmo studio e filtro scadenze
│   ├── database.py        # Inizializzazione e configurazione del database SQLAlchemy
│   ├── my_db.py           # Definizione modelli relazionali e popolamento dati iniziali UNIMORE
│   └── routes.py          # Gestione sessione, OAuth callback, endpoint HTTP e operazioni CRUD
├── static/
│   ├── css/
│   │   └── style.css      # Foglio di stile responsive e codifica cromatica
│   └── js/
│       └── main.js        # Calendario unificato, AJAX (fetch), notifiche e mappa Leaflet
├── templates/
│   ├── dashboard.html     # Vista principale (KPI, conflitti, scadenze, calendario, CRUD)
│   ├── login.html         # Accesso studenti con Google OAuth (@studenti.unimore.it)
│   ├── map.html           # Mappa interattiva sedi d'esame UNIMORE
│   └── profile.html       # Riepilogo sessione, statistiche CFU e reset dati
├── docs/                  # Lucidi della presentazione (PDF / PPTX)
├── run.py                 # Entry point dell'applicazione Flask
├── requirements.txt       # Dipendenze Python del progetto
└── README.md              # Documentazione tecnica
```

---

## 3. Installazione e Avvio in Locale

### Prerequisiti

- **Python 3.10+**
- **pip** (gestore pacchetti Python)
- Credenziali **Google OAuth 2.0** (Google Cloud Console) per l'accesso con account `@studenti.unimore.it`

### Procedura di avvio

1. **Clonare il repository:**
   ```bash
   git clone [https://github.com/ceci-grazio/Session-Hero.git](https://github.com/ceci-grazio/Session-Hero.git)
   cd "Session-Hero"
   ```

2. **Creare e attivare un ambiente virtuale:**

   *Windows (PowerShell):*
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```

   *macOS / Linux:*
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Installare le dipendenze:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configurare le variabili d'ambiente:**
   Creare un file `.env` nella cartella principale (`Session Hero/`) con le seguenti chiavi:
   ```env
   GOOGLE_CLIENT_ID=il_tuo_google_client_id
   GOOGLE_CLIENT_SECRET=il_tuo_google_client_secret
   ```
   > **Come ottenere le credenziali OAuth 2.0:** accedere a [Google Cloud Console](https://console.cloud.google.com/), creare un progetto, andare su *API e servizi → Credenziali → Crea credenziali → ID client OAuth* (tipo **Applicazione web**) e inserire tra gli **URI di reindirizzamento autorizzati** l'indirizzo `http://127.0.0.1:5000/auth/google/callback`.

5. **Avviare il server Flask:**
   ```bash
   python run.py
   ```

6. **Aprire l'applicazione nel browser:**
   Collegarsi all'indirizzo `http://127.0.0.1:5000`.
   Al primo avvio il database SQLite viene generato automaticamente con il catalogo degli appelli UNIMORE precaricato.

---

## 4. Presentazione

I lucidi utilizzati per la discussione della tesina sono disponibili nella cartella `docs/` del repository.

---

## 5. Dichiarazione d'uso di Strumenti di AI

Si dichiara che per la realizzazione del presente progetto software ci si è avvalsi dell'ausilio dei seguenti strumenti di Intelligenza Artificiale Generativa:

- **Google Gemini:** utilizzato come supporto per attività di brainstorming architetturale, stesura di codice, perfezionamento della logica di aggiornamento asincrono lato client (`fetch` + `DOMParser`), integrazione della libreria Flatpickr e stesura della documentazione tecnica.

L'ideazione del progetto, la definizione dei requisiti di dominio UNIMORE, l'architettura del software, gli algoritmi di pianificazione (`planner.py`) e la strutturazione delle viste rimangono interamente frutto dell'elaborazione originale dell'autore.

L'autore dichiara di aver effettuato personalmente la verifica funzionale e di sicurezza del codice generato, **assumendosi la piena e personale responsabilità del progetto presentato**.