# Rakit Studio

**Brief → PRD → desain → task → QA → handover.**

Rakit adalah workspace open-source, self-hosted, dan BYO-model untuk mengubah brief website freelance menjadi rencana kerja yang bisa direview. Rakit menyimpan versi dokumen, dependency task, bukti verifikasi, prototype, dan paket handover.

![Rakit workspace](docs/assets/dashboard.jpg)

## Pilih cara memakai AI

| Mode | Perlu API key? | Cara kerja |
| --- | --- | --- |
| **Manual** | Tidak | Rakit membuat prompt → copy ke ChatGPT/Claude/model apa pun → paste jawaban kembali ke Rakit. |
| **API provider** | Ya | Rakit memanggil API resmi Anthropic, OpenAI, Gemini, atau endpoint OpenAI-compatible. |
| **Model lokal** | Tidak | Rakit memanggil Ollama di komputer sendiri, misalnya `http://localhost:11434`. |

### Penting: subscription chat bukan API

Subscription ChatGPT/Claude biasanya memberi akses ke aplikasi chat, bukan otomatis akses API untuk aplikasi lain. Rakit tidak bisa memakai login subscription atau password chat sebagai API key.

Kalau tidak mau membayar API, gunakan **Mode manual** atau **Ollama**. Kalau ingin Rakit memanggil model otomatis, gunakan API key/provider yang memang menyediakan endpoint API. Detail adapter ada di [docs/PROVIDERS.md](docs/PROVIDERS.md).

## Mulai dalam 5 menit

Syarat: Node.js **22.13+** (Node 24 LTS direkomendasikan).

```bash
git clone https://github.com/RevokatusIvo/rakit-studio.git
cd rakit-studio
npm ci
npm run dev
```

Buka [http://127.0.0.1:3000](http://127.0.0.1:3000), lalu buat akun pertama. Akun pertama menjadi owner workspace. Tidak ada akun/password default.

Data lokal dan encryption key berada di `data/` dan sengaja diabaikan Git. Jangan commit folder itu.

## Alur kerja freelance

1. Buat project dari brief atau template.
2. Simpan jawaban klarifikasi dan asumsi.
3. Buat PRD, arsitektur, dan prototype visual.
4. Generate task; review acceptance criteria dan dependency.
5. Export handover atau prompt untuk coding agent.
6. Implementasikan task satu per satu di repository client.
7. Catat hasil QA dan batasan sebelum delivery.

Rakit **tidak** menjalankan shell command hasil AI, tidak otomatis deploy website, dan tidak menjamin task selesai hanya karena statusnya `done`.

## Konfigurasi provider API

Buka **Model & API → Tambah model**, lalu isi provider, model ID, base URL, dan API key bila diperlukan. API key disimpan server-side dan tidak boleh dimasukkan ke Git.

Provider yang didukung:

- Anthropic / Claude
- OpenAI
- Gemini
- OpenAI-compatible endpoint
- Ollama

Tidak ada provider inference gratis yang disediakan oleh repository ini. Biaya API, hosting, domain, dan listrik ditanggung operator masing-masing.

## Coding-agent CLI

Buat token di **Model & API → Hubungkan coding agent**, lalu simpan sebagai environment variable:

```powershell
$env:RAKIT_URL = 'http://127.0.0.1:3000'
$env:RAKIT_TOKEN = 'TOKEN_KAMU'
npm run cli -- projects
npm run cli -- plan PROJECT_ID
npm run cli -- next PROJECT_ID
npm run cli -- task PROJECT_ID TASK_ID start
npm run cli -- task PROJECT_ID TASK_ID complete --note "Hasil verifikasi aktual"
```

Untuk indexing repository client, baca [docs/API.md](docs/API.md) dan aturan privacy di [SECURITY.md](SECURITY.md) terlebih dahulu.

## Docker

```bash
docker compose up --build
```

Buka `http://127.0.0.1:3000`. Untuk akses jaringan, gunakan HTTPS reverse proxy, set `RAKIT_ORIGIN`, siapkan backup, dan pahami model keamanan di [SECURITY.md](SECURITY.md).

## Dokumentasi

- [Panduan maintainer open-source](docs/OPEN_SOURCE.md)
- [Arsitektur](docs/ARCHITECTURE.md)
- [Provider dan API](docs/PROVIDERS.md)
- [API dan CLI](docs/API.md)
- [Kontribusi](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [Hasil verifikasi](docs/VERIFICATION.md)

## Development

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run test:production
```

Test memakai fixture lokal; test tidak membutuhkan API key provider aktif.

## License

MIT. Lihat [LICENSE](LICENSE). Kamu boleh fork, modifikasi, self-host, dan memakai Rakit untuk pekerjaan freelance komersial sesuai lisensi.
