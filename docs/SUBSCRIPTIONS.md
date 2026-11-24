# Subscription lokal

Konektor ini menjalankan **Codex CLI / Claude Code resmi** yang terpasang di komputer operator. Login awal berlangsung melalui CLI tersebut. Rakit mengirim konteks planning melalui stdin dan membaca jawaban final otomatis; tidak perlu copy-paste jawaban atau API key tambahan.

## Setup

1. Install Node 24 LTS dan CLI resmi: [Codex](https://developers.openai.com/codex/cli), [Claude Code](https://code.claude.com/docs/en/setup).
2. Login sesuai provider: `codex login` atau `claude auth login`. Pilih akun subscription; login API key tidak diterima oleh konektor ini.
3. Jalankan `npm run dev:subscriptions`. Untuk production build lokal: `npm run build`, lalu `npm run start:subscriptions -- --hostname 127.0.0.1 --port 3000`.
4. Buka localhost, login dengan **akun Rakit pertama** instance tersebut.
5. Buka **Model & API → Pakai subscription → Periksa koneksi**.
6. Biarkan model `default`, lalu klik **Gunakan subscription**. Alias/ID model boleh diisi jika tersedia di CLI dan plan akun.
7. Pilih koneksi itu pada **Model per tahap** atau pemilih model saat generate PRD, arsitektur, desain, task, chat, QA, atau handover.

Tombol **Periksa koneksi** membaca status login tanpa inference. Tombol **Tes** dan generate memakai kuota subscription. Login terdeteksi belum menjamin model tertentu tersedia atau kuota masih cukup. Tidak ada fallback ke API berbayar atau model lain yang disediakan Rakit.

## Cara kerja dan batasan

- ChatGPT: `codex exec` dengan JSON events; hanya jawaban final dengan `turn.completed` diterima.
- Claude: `claude --print --output-format json`; hanya result success dan exit code 0 diterima. Rakit tidak menyediakan OAuth Claude sendiri dan tidak membaca credential/session file Claude.
- CLI berjalan tanpa shell, di direktori sementara baru, dengan teks konteks melalui stdin. Codex memakai read-only sandbox, mengabaikan konfigurasi user, menonaktifkan shell/tool integrasi; Claude memakai daftar built-in tools kosong, restricted mode, tanpa MCP/user settings/hooks. Tidak digunakan untuk implementasi kode atau membuka repository klien.
- Versi CLI harus mendukung flags yang digunakan. Lingkungan pengembangan memeriksa Codex 0.162.1 dan Claude Code 2.1.296; update CLI jika flags ditolak. Ini bukan janji kompatibilitas seluruh versi lama.
- Rakit memakai sesi native milik OS user yang menjalankan server. Akses memerlukan opt-in `RAKIT_LOCAL_SUBSCRIPTIONS=true`, akun pertama, loopback hostname dan browser same-origin. Jangan proxy konektor ini sebagai layanan publik atau multiuser. Pembatasan aplikasi tidak menggantikan isolasi OS.
- Teks saja. Jika Kirim gambar diaktifkan, konektor menolak secara eksplisit; gunakan API adapter untuk gambar. Prototype HTML tetap dapat dihasilkan sebagai teks.
- Satu generasi per CLI pada satu waktu, timeout 3 menit, output maksimum 4 MB. Batas token/parameter API di form API tidak dipakai konektor CLI.
- API credential environment dibuang dari child process. CLI tetap menyimpan dan memperbarui login sendiri. Rakit tidak menyalin subscription token ke database, ekspor atau browser.
- Docker dan remote hosting tidak didukung oleh konektor lokal ini. Gunakan API/manual mode untuk instalasi tersebut.

## Troubleshooting

- **CLI belum ditemukan**: restart Rakit setelah install agar PATH baru terbaca. Operator dapat mengisi `RAKIT_CODEX_BIN` / `RAKIT_CLAUDE_BIN` dengan path absolut executable resmi atau entrypoint JavaScript CLI. Path tidak dapat diubah melalui HTTP. Wrapper `.cmd`, `.bat`, `.ps1` tidak dijalankan.
- **Subscription belum terdeteksi**: jalankan `codex login status` / `claude auth status`; pastikan memakai OS user yang sama dengan proses Rakit. Login API key tidak menggunakan subscription.
- **CLI gagal / kuota habis**: lihat status dan uji CLI langsung. Kegagalan native CLI tidak mengganti dokumen tersimpan.
- **Claude gagal refresh OAuth**: tunggu proses refresh lain selesai; bila tetap gagal, jalankan `claude auth login` sendiri. Rakit tidak mengubah atau menghapus credential native untuk memperbaikinya.
- **Model ditolak**: gunakan `default` atau alias/ID yang memang tersedia di CLI akun tersebut.
- **Nonaktifkan**: hapus konfigurasi model di Rakit. Untuk logout native, jalankan `codex logout` / `claude auth logout`. Menghapus model Rakit tidak logout sesi CLI yang dipakai aplikasi lain.

## Sumber

- [Codex non-interactive](https://developers.openai.com/codex/noninteractive)
- [Claude Code programmatically](https://code.claude.com/docs/en/headless)
- [Claude Code authentication and product boundaries](https://code.claude.com/docs/en/legal-and-compliance)
- [Sign in with ChatGPT untuk aplikasi OSS](https://developers.openai.com/siwc/token-sharing-open-source) adalah jalur OAuth langsung terpisah; versi konektor ini memakai CLI native dan tidak mengimplementasikan flow OAuth langsung tersebut.
