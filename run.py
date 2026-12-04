import os
from dotenv import load_dotenv
from flask import Flask
from flask_login import LoginManager
from app.database import db, User
from app.routes import register_routes

# Carica le variabili dal file .env (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET)
load_dotenv()

# creo l'oggetto principale dell'applicazione web
app = Flask(__name__)

# Configurazione sicurezza e database
app.config['SECRET_KEY'] = 'chiave-segreta-session-hero-2026'
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'session_hero.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Colleghiamo le estensioni all'app
db.init_app(app)
login_manager = LoginManager(app)
login_manager.login_view = 'login'

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

register_routes(app)

# Avvio del server e creazione fisica delle tabelle
if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True)