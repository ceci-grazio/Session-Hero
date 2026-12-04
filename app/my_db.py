from datetime import datetime, timedelta
from app.database import db, Exam


def create_default_exams_for_user(user_id):
    """Popola i 14 appelli base Unimore per uno specifico utente."""
    def crea_appello(materia, cfu, anno, mese, giorno, ora, minuti, sede, pag_tot, pag_studiate):
        data_appello = datetime(anno, mese, giorno, ora, minuti)
        scadenza_esse3 = (data_appello - timedelta(days=7)).date()
        return Exam(
            user_id=user_id,
            subject=materia,
            cfu=cfu,
            exam_date=data_appello,
            registration_deadline=scadenza_esse3,
            location=sede,
            total_pages=pag_tot,
            studied_pages=pag_studiate,
            is_selected=False
        )

    exams_data = [
        # --- INGEGNERIA DEL SOFTWARE (9 CFU) ---
        crea_appello("Ingegneria del Software", 9, 2027, 1, 13, 9, 30, "DIEF - Via Vivarelli 10, Modena", 280, 95),
        crea_appello("Ingegneria del Software", 9, 2027, 1, 27, 9, 30, "DIEF - Via Vivarelli 10, Modena", 280, 95),
        crea_appello("Ingegneria del Software", 9, 2027, 2, 16, 9, 30, "DIEF - Via Vivarelli 10, Modena", 280, 95),

        # --- TECNOLOGIE WEB (6 CFU) ---
        crea_appello("Tecnologie Web", 6, 2027, 1, 14, 14, 0, "DIEF - Via Vivarelli 10, Modena", 320, 120),
        crea_appello("Tecnologie Web", 6, 2027, 2, 2, 14, 0, "DIEF - Via Vivarelli 10, Modena", 320, 120),
        crea_appello("Tecnologie Web", 6, 2027, 2, 18, 14, 0, "DIEF - Via Vivarelli 10, Modena", 320, 120),

        # --- TELECOMUNICAZIONI (9 CFU) ---
        crea_appello("Telecomunicazioni", 9, 2027, 1, 15, 10, 0, "DIEF - Via Vivarelli 10, Modena", 260, 40),
        crea_appello("Telecomunicazioni", 9, 2027, 2, 12, 10, 0, "DIEF - Via Vivarelli 10, Modena", 260, 40),

        # --- STRUTTURE DATI E ALGORITMI (9 CFU) ---
        crea_appello("Strutture Dati e Algoritmi", 9, 2027, 1, 18, 9, 0, "FIM - Via Campi 213/B, Modena", 400, 110),
        crea_appello("Strutture Dati e Algoritmi", 9, 2027, 2, 12, 14, 30, "FIM - Via Campi 213/B, Modena", 400, 110),

        # --- ARCHITETTURA DEI CALCOLATORI (9 CFU) ---
        crea_appello("Architettura dei Calcolatori", 9, 2027, 1, 19, 9, 0, "DIEF - Via Vivarelli 10, Modena", 380, 60),
        crea_appello("Architettura dei Calcolatori", 9, 2027, 1, 29, 9, 0, "DIEF - Via Vivarelli 10, Modena", 380, 60),
        crea_appello("Architettura dei Calcolatori", 9, 2027, 2, 9, 9, 0, "DIEF - Via Vivarelli 10, Modena", 380, 60),
        crea_appello("Architettura dei Calcolatori", 9, 2027, 2, 19, 9, 0, "DIEF - Via Vivarelli 10, Modena", 380, 60),
    ]

    db.session.add_all(exams_data)
    db.session.commit()