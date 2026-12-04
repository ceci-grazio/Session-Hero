import os
from datetime import datetime
from authlib.integrations.flask_client import OAuth
from flask import render_template, redirect, url_for, request, flash, jsonify
from flask_login import login_user, logout_user, login_required, current_user
from app.database import db, User, Exam, PersonalCommitment
from app.my_db import create_default_exams_for_user
from app.utils.planner import analyze_exams


def register_routes(app):
    # Configurazione client OAuth2 Google per SSO istituzionale Unimore
    oauth = OAuth(app)
    google = oauth.register(
        name='google',
        client_id=os.getenv('GOOGLE_CLIENT_ID'),
        client_secret=os.getenv('GOOGLE_CLIENT_SECRET'),
        server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
        client_kwargs={
            'scope': 'openid email profile'
        }
    )

    # --- AUTENTICAZIONE SSO UNIMORE (GOOGLE OAUTH2) ---
    @app.route('/login')
    def login():
        if current_user.is_authenticated:
            return redirect(url_for('dashboard'))
        return render_template('login.html')

    @app.route('/auth/google')
    def auth_google():
        if current_user.is_authenticated:
            return redirect(url_for('dashboard'))
        redirect_uri = url_for('auth_google_callback', _external=True)
        # hd='studenti.unimore.it' suggerisce a Google di mostrare subito l'account istituzionale Unimore
        return google.authorize_redirect(redirect_uri, hd='studenti.unimore.it', prompt='select_account')

    @app.route('/auth/google/callback')
    def auth_google_callback():
        try:
            token = google.authorize_access_token()
            user_info = token.get('userinfo')
            if not user_info:
                user_info = google.userinfo()
        except Exception:
            flash('Autenticazione con Google non riuscita o annullata. Riprova.', 'danger')
            return redirect(url_for('login'))

        email = user_info.get('email', '').strip().lower()
        full_name = user_info.get('name', '').strip() or email.split('@')[0]

        # Verifica stretta del dominio istituzionale Unimore
        if not email.endswith('@studenti.unimore.it'):
            flash('Accesso consentito solo con account istituzionale @studenti.unimore.it.', 'danger')
            return redirect(url_for('login'))

        # Cerca lo studente nel DB locale; se è il primo accesso, crea profilo e catalogo appelli
        user = User.query.filter_by(email=email).first()
        if not user:
            user = User(
                email=email,
                full_name=full_name,
            )
            db.session.add(user)
            db.session.commit()
            create_default_exams_for_user(user.id)

        login_user(user)
        return redirect(url_for('dashboard'))

    @app.route('/logout')
    @login_required
    def logout():
        logout_user()
        flash('Disconnessione effettuata con successo.', 'info')
        return redirect(url_for('login'))

    # --- VISTA 1 (RADICE) & VISTA 2: DASHBOARD E PIANIFICAZIONE ---
    @app.route('/')
    def index():
        if current_user.is_authenticated:
            return redirect(url_for('dashboard'))
        return redirect(url_for('login'))

    @app.route('/dashboard')
    @login_required
    def dashboard():
        exams = Exam.query.filter_by(user_id=current_user.id).order_by(Exam.exam_date.asc()).all()
        commitments = PersonalCommitment.query.filter_by(user_id=current_user.id).order_by(PersonalCommitment.start_time.asc()).all()
        analysis = analyze_exams(exams)

        return render_template(
            'dashboard.html',
            user=current_user,
            exams=exams,
            commitments=commitments,
            analysis=analysis
        )

    @app.route('/exam/<int:exam_id>/toggle', methods=['POST'])
    @login_required
    def toggle_exam(exam_id):
        exam = Exam.query.filter_by(id=exam_id, user_id=current_user.id).first_or_404()
        exam.is_selected = not exam.is_selected
        db.session.commit()
        if exam.is_selected:
            return redirect(url_for('dashboard', check_notify=1))
        return redirect(url_for('dashboard'))

    @app.route('/exam/<int:exam_id>/progress', methods=['POST'])
    @login_required
    def update_progress(exam_id):
        exam = Exam.query.filter_by(id=exam_id, user_id=current_user.id).first_or_404()
        try:
            studied = int(request.form.get('studied_pages', exam.studied_pages))
            total = int(request.form.get('total_pages', exam.total_pages))
            exam.total_pages = max(1, total)
            exam.studied_pages = max(0, min(studied, exam.total_pages))

            deadline_str = request.form.get('registration_deadline', '').strip()
            if deadline_str:
                exam.registration_deadline = datetime.strptime(deadline_str, "%Y-%m-%d").date()

            db.session.commit()
            flash(f'Dati aggiornati per {exam.subject}.', 'success')
        except ValueError:
            flash('Inserisci valori validi per pagine o data di scadenza.', 'danger')

        return redirect(url_for('dashboard', check_notify=1))

    @app.route('/commitment/add', methods=['POST'])
    @login_required
    def add_commitment():
        title = request.form.get('title', '').strip()
        date_str = request.form.get('date', '')
        start_str = request.form.get('start_time', '')
        end_str = request.form.get('end_time', '')
        category = request.form.get('category', 'Personale')

        if not title or not date_str or not start_str or not end_str:
            flash('Compila tutti i campi dell’impegno personale.', 'danger')
            return redirect(url_for('dashboard'))

        try:
            start_dt = datetime.strptime(f"{date_str} {start_str}", "%Y-%m-%d %H:%M")
            end_dt = datetime.strptime(f"{date_str} {end_str}", "%Y-%m-%d %H:%M")

            if end_dt <= start_dt:
                flash("L'orario di fine deve essere successivo all'inizio.", 'danger')
                return redirect(url_for('dashboard'))

            commitment = PersonalCommitment(
                title=title,
                start_time=start_dt,
                end_time=end_dt,
                category=category,
                user_id=current_user.id
            )
            db.session.add(commitment)
            db.session.commit()
            flash('Impegno aggiunto al calendario.', 'success')
        except ValueError:
            flash('Formato data o ora non valido.', 'danger')

        return redirect(url_for('dashboard'))

    @app.route('/commitment/<int:commitment_id>/delete', methods=['POST'])
    @login_required
    def delete_commitment(commitment_id):
        commitment = PersonalCommitment.query.filter_by(id=commitment_id, user_id=current_user.id).first_or_404()
        db.session.delete(commitment)
        db.session.commit()
        return redirect(url_for('dashboard'))

    # --- VISTA 3: MAPPA INTERATTIVA SEDI UNIMORE (LEAFLET + OPENSTREETMAP) ---
    @app.route('/map')
    @login_required
    def exam_map():
        exams = Exam.query.filter_by(user_id=current_user.id).order_by(Exam.exam_date.asc()).all()
        return render_template('map.html', user=current_user, exams=exams)

    @app.route('/api/exams-map')
    @login_required
    def api_exams_map():
        venues_coords = {
            "DIEF - Via Vivarelli 10, Modena": {
                "address": "Via Pietro Vivarelli 10, Modena",
                "lat": 44.6295,
                "lng": 10.9488
            },
            "FIM - Via Campi 213/B, Modena": {
                "address": "Via Giuseppe Campi 213/B, Modena",
                "lat": 44.6318,
                "lng": 10.9445
            }
        }

        exams = Exam.query.filter_by(user_id=current_user.id).order_by(Exam.exam_date.asc()).all()
        exams_list = []
        for exam in exams:
            loc_name = exam.location or "DIEF - Via Vivarelli 10, Modena"
            coords = venues_coords.get(loc_name, venues_coords["DIEF - Via Vivarelli 10, Modena"])
            exams_list.append({
                "id": exam.id,
                "subject": exam.subject,
                "cfu": exam.cfu,
                "date": exam.exam_date.strftime('%d/%m/%Y • %H:%M'),
                "is_selected": exam.is_selected,
                "studied_pages": exam.studied_pages,
                "total_pages": exam.total_pages,
                "campus": loc_name,
                "address": coords["address"],
                "lat": coords["lat"],
                "lng": coords["lng"]
            })

        return jsonify({
            "exams": exams_list
        })

    # --- VISTA 4: PROFILO STUDENTE & RIEPILOGO APPELLI SELEZIONATI ---
    @app.route('/profile')
    @login_required
    def profile():
        selected_exams = Exam.query.filter_by(
            user_id=current_user.id,
            is_selected=True
        ).order_by(Exam.exam_date.asc()).all()
        commitments_count = PersonalCommitment.query.filter_by(user_id=current_user.id).count()
        total_cfu = sum(e.cfu for e in selected_exams)
        total_pages = sum(e.total_pages for e in selected_exams)
        studied_pages = sum(e.studied_pages for e in selected_exams)
        return render_template(
            'profile.html',
            user=current_user,
            selected_exams=selected_exams,
            total_cfu=total_cfu,
            total_pages=total_pages,
            studied_pages=studied_pages,
            commitments_count=commitments_count
        )

    @app.route('/session/reset', methods=['POST'])
    @login_required
    def reset_session():
        exams = Exam.query.filter_by(user_id=current_user.id).all()
        for exam in exams:
            exam.is_selected = False
            exam.studied_pages = 0
        db.session.commit()
        flash('Selezione appelli e pagine studiate azzerate.', 'info')
        return redirect(url_for('profile'))