from flask import Flask, request, render_template_string, redirect, url_for, send_file
import sqlite3
import datetime
import os

app = Flask(__name__)
DB_FILE = 'safelink.db'
ADMIN_PIN = "1234"  # Secret PIN to protect deletions

# Initialize the database
def init_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS alerts
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, 
                  loc TEXT, res TEXT, stat TEXT, time TEXT)''')
    conn.commit()
    conn.close()
init_db()

# --- HIGHLY ACCESSIBLE UI WITH SEARCH BOX ONLY ---
HTML_PAGE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kasur SafeLink</title>
    <style>
        body { 
            background-color: #f4f6f9; 
            color: #1a1a1a; 
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; 
            padding: 15px; margin: 0; line-height: 1.5;
        }
        .container { max-width: 500px; margin: 0 auto; }
        h2 { text-align: center; color: #0056b3; margin-bottom: 20px; font-weight: 700; }
        .card { background: #ffffff; border-radius: 12px; padding: 20px; margin-bottom: 15px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); border: 1px solid #e1e4e8; }
        label { display: block; font-weight: bold; margin-bottom: 6px; color: #4a5568; font-size: 14px; }
        input, select { background: #f8fafc; color: #1a1a1a; border: 2px solid #cbd5e1; border-radius: 8px; padding: 12px; width: 100%; margin-bottom: 15px; box-sizing: border-box; font-size: 16px; }
        button { background: #0056b3; color: #ffffff; border: none; border-radius: 8px; padding: 14px; font-size: 18px; font-weight: bold; cursor: pointer; width: 100%; }
        .btn-sync { background: #28a745; margin-top: 10px; }
        .btn-download { background: #6c757d; margin-top: 10px; }
        
        /* New Styling for the Search Input Field */
        .search-box { 
            border: 2px solid #0056b3; 
            background: #ffffff; 
            margin-bottom: 15px; 
            padding: 12px; 
        }

        .badge { display: inline-block; padding: 4px 8px; border-radius: 6px; font-size: 12px; font-weight: bold; text-transform: uppercase; }
        .status-AVAILABLE { background-color: #d1e7dd; color: #0f5132; }
        .status-DEPLETED { background-color: #f8d7da; color: #842029; }
        
        .alert-item { border-bottom: 1px solid #edf2f7; padding: 12px 0; display: flex; justify-content: space-between; align-items: flex-start; }
        .alert-item:last-child { border-bottom: none; }
        .alert-content { flex-grow: 1; padding-right: 10px; }
        .alert-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
        .alert-time { font-size: 12px; color: #718096; }
        .alert-title { font-size: 16px; font-weight: bold; margin: 0; color: #2d3748; }
        .alert-loc { font-size: 14px; color: #4a5568; margin: 2px 0 0 0; }
        
        .btn-delete-single {
            background: #fff5f5; color: #e53e3e; border: 1px solid #fed7d7; border-radius: 6px;
            width: 32px; height: 32px; font-size: 16px; font-weight: bold; cursor: pointer;
            display: flex; align-items: center; justify-content: center; padding: 0; margin-top: 5px;
        }
    </style>
    <script>
        function confirmDelete(formElement) {
            let pin = prompt("Enter Secret Admin PIN to remove this alert:");
            if (pin === null) return false;
            formElement.querySelector('.pin-input').value = pin;
            return true;
        }
    </script>
</head>
<body>
    <div class="container">
        <h2>📍 Kasur SafeLink</h2>
        
        <!-- BROADCAST FORM -->
        <div class="card">
            <form action="/add" method="POST">
                <label for="loc">📍 Location / Hospital Name</label>
                <input type="text" id="loc" name="loc" placeholder="e.g., Shifa Hospital, Model Town" required>
                <label for="res">💉 Resource Needed or Available</label>
                <input type="text" id="res" name="res" placeholder="e.g., Insulin, Clean Water" required>
                <label for="stat">📊 Current Availability Status</label>
                <select id="stat" name="stat">
                    <option value="AVAILABLE">🟢 Available</option>
                    <option value="DEPLETED">🔴 Depleted / Urgently Needed</option>
                </select>
                <button type="submit">📢 Broadcast Alert</button>
            </form>
        </div>

        <!-- OFFLINE MESH DATA SYNC CARD -->
        <div class="card" style="border: 2px dashed #28a745;">
            <h3 style="margin-top:0; color:#28a745;">🔄 Offline Data Sync Station</h3>
            <p style="font-size:13px; color:#4a5568; margin-bottom:12px;">Sync data with other phones or laptops without internet:</p>
            <a href="/download-db"><button class="btn-sync btn-download">📥 Download Laptop Logs to Phone</button></a>
            <hr style="border:0; border-top:1px solid #e1e4e8; margin:15px 0;">
            <form action="/upload-db" method="POST" enctype="multipart/form-data">
                <label for="file">📤 Upload Phone Logs to Laptop:</label>
                <input type="file" id="file" name="db_file" accept=".db" required>
                <button type="submit" class="btn-sync">🔄 Overwrite & Merge Station</button>
            </form>
        </div>
        
        <!-- LIVE FEED WITH SEARCH BAR -->
        <div class="card">
            <h3 style="margin-top:0; color:#2d3748; border-bottom: 2px solid #e2e8f0; padding-bottom:8px;">Live Local Broadcasts</h3>
            
            <!-- --- SEARCH FORM FORM FORM --- -->
            <form action="/" method="GET" style="margin:0;">
                <input type="text" name="search" class="search-box" placeholder="🔍 Search by keyword (e.g. Insulin, Shifa)..." value="{{ search_query }}">
                <button type="submit" style="display:none;">Search</button>
            </form>

            {% if error_msg %}
                <p style="color: #e53e3e; font-weight: bold; background: #fff5f5; padding: 10px; border-radius: 6px; text-align: center;">⚠️ {{ error_msg }}</p>
            {% endif %}

            {% if not alerts %}
                <p style="color:#718096; text-align:center;">No matching broadcast logs found.</p>
            {% endif %}
            
            {% for alert in alerts %}
            <div class="alert-item">
                <div class="alert-content">
                    <div class="alert-header">
                        <p class="alert-title">{{ alert[2] }}</p>
                        <span class="badge status-{{ alert[3] }}">{{ alert[3] }}</span>
                    </div>
                    <p class="alert-loc">Location: {{ alert[1] }}</p>
                    <span class="alert-time">🕒 Logged at {{ alert[4] }}</span>
                </div>
                
                <form action="/delete/{{ alert[0] }}" method="POST" onsubmit="return confirmDelete(this);" style="margin:0;">
                    <input type="hidden" name="user_pin" class="pin-input">
                    <button type="submit" class="btn-delete-single" title="Delete Alert">✕</button>
                </form>
            </div>
            {% endfor %}
        </div>
    </div>
</body>
</html>
"""

@app.route('/')
def index():
    search_query = request.args.get('search', '').strip()
    error_msg = request.args.get('error')
    
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    if search_query:
        # Search the location OR resource columns for whatever the user types in
        c.execute("SELECT * FROM alerts WHERE loc LIKE ? OR res LIKE ? ORDER BY id DESC", 
                  ('%'+search_query+'%', '%'+search_query+'%'))
    else:
        # If search box is empty, pull everything normally
        c.execute("SELECT * FROM alerts ORDER BY id DESC")
        
    data = c.fetchall()
    conn.close()
    return render_template_string(HTML_PAGE, alerts=data, search_query=search_query, error_msg=error_msg)

@app.route('/add', methods=['POST'])
def add():
    loc = request.form['loc']
    res = request.form['res']
    stat = request.form['stat']
    time_str = datetime.datetime.now().strftime("%H:%M")
    
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("INSERT INTO alerts (loc, res, stat, time) VALUES (?, ?, ?, ?)", (loc, res, stat, time_str))
    conn.commit()
    conn.close()
    return redirect(url_for('index'))

@app.route('/download-db')
def download_db():
    if os.path.exists(DB_FILE):
        return send_file(DB_FILE, as_attachment=True)
    return "Database file not found", 404

@app.route('/upload-db', methods=['POST'])
def upload_db():
    if 'db_file' not in request.files:
        return "No file part", 404
    file = request.files['db_file']
    if file.filename == '':
        return "No selected file", 404
    if file:
        file.save(DB_FILE)
        return "<h2>🔄 Sync Complete! Laptop Data Updated. <a href='/'>Go Back</a></h2>"

@app.route('/delete/<int:alert_id>', methods=['POST'])
def delete_alert(alert_id):
    submitted_pin = request.form.get('user_pin')
    if submitted_pin != ADMIN_PIN:
        return redirect(url_for('index', error="Invalid Admin PIN! Delete request blocked."))
        
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("DELETE FROM alerts WHERE id = ?", (alert_id,))
    conn.commit()
    conn.close()
    return redirect(url_for('index'))

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=80)
