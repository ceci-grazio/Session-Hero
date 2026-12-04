from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin # usermixin aggiunge al modello User le proprietà richieste per gestire la sessione web

#Creo l'oggetto centrale che gestirà la connessione al database e che importeremo negli altri file dell'app.
db = SQLAlchemy()

#tabella utenti
class User(db.Model, UserMixin):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False) #nullable indica il campo obbligatorio, unique impedisce duplicati
    full_name = db.Column(db.String(100), nullable=False)
    
    # Relazioni 1-a-N (uno studente ha molti esami, impegni e sessioni di studio)
    exams = db.relationship('Exam', backref='student', lazy=True, cascade="all, delete-orphan")
    #db.relationship crea un collegamento logico in Python
    # cascade -> se uno studente elimina il proprio account -> si eliminano tutti i suoi dati
    commitments = db.relationship('PersonalCommitment', backref='student', lazy=True, cascade="all, delete-orphan") #sono gli impegni
    study_sessions = db.relationship('StudySession', backref='student', lazy=True, cascade="all, delete-orphan")


# tabella esami
class Exam(db.Model):
    __tablename__ = 'exams'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    #Collega fisicamente ogni esame all'id di un utente preciso nella tabella users. È ciò che garantisce la privacy.
    
    subject = db.Column(db.String(100), nullable=False)        # Es. "Tecnologie Web"
    cfu = db.Column(db.Integer, nullable=False)                # Es. 9
    exam_date = db.Column(db.DateTime, nullable=False)         # Data e ora dell'appello
    registration_deadline = db.Column(db.Date, nullable=True)  # Scadenza iscrizione Esse3
    location = db.Column(db.String(100), nullable=False)       # Es. "DIEF - Via Vivarelli 10"
    
    # Campi per il piano di studio e materiali
    total_pages = db.Column(db.Integer, default=0)
    studied_pages = db.Column(db.Integer, default=0)
    pdf_filename = db.Column(db.String(200), nullable=True)    # Nome eventuale PDF caricato
    is_selected = db.Column(db.Boolean, default=True)          # True = lo studente vuole darlo


# tabella impegni
class PersonalCommitment(db.Model):
    __tablename__ = 'personal_commitments'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    
    title = db.Column(db.String(100), nullable=False)          # Es. "Turno lavoro"
    start_time = db.Column(db.DateTime, nullable=False)
    end_time = db.Column(db.DateTime, nullable=False)
    category = db.Column(db.String(50), default="Personale")


# tabella studio
class StudySession(db.Model):
    __tablename__ = 'study_sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.id'), nullable=False)
    
    study_date = db.Column(db.Date, nullable=False)
    planned_hours = db.Column(db.Float, nullable=False)
    planned_pages = db.Column(db.Integer, default=0)
    completed = db.Column(db.Boolean, default=False)