export const templates = [
  {
    id: "company",
    name: "Company profile",
    category: "Bisnis",
    color: "#8070de",
    icon: "building",
    description: "Website bisnis yang jelas, kredibel, dan gampang dikelola.",
    brief:
      "Buat website company profile untuk bisnis jasa. Halaman: beranda, tentang, layanan, portofolio, dan kontak. Tujuan utama mengubah pengunjung menjadi inquiry lewat WhatsApp atau form. Perlu mobile responsive, SEO dasar, aksesibilitas, dan konten yang mudah diperbarui. Brand, aset, target audience spesifik dan hosting perlu diklarifikasi. Jangan menambahkan akun atau pembayaran tanpa kebutuhan.",
  },
  {
    id: "booking",
    name: "Booking & layanan",
    category: "Layanan",
    color: "#459c8c",
    icon: "calendar",
    description: "Atur layanan, jadwal, dan perjalanan pemesanan.",
    brief:
      "Website booking untuk usaha layanan. Pengunjung melihat layanan, durasi, harga, lalu memilih tanggal dan slot yang tersedia. Admin mengelola layanan, jam operasional, kapasitas dan reservasi. Perlu aturan timezone, pembatalan, konflik slot dan konfirmasi. Pilihan pembayaran, notifikasi, peran staf dan kebutuhan login harus diklarifikasi sebelum ditetapkan.",
  },
  {
    id: "store",
    name: "Toko online",
    category: "Commerce",
    color: "#c78c4c",
    icon: "store",
    description: "Katalog sampai checkout dengan scope yang terukur.",
    brief:
      "Bangun toko online untuk bisnis kecil: katalog, kategori, detail produk, keranjang, checkout, dan panel admin produk/pesanan. Klien perlu menentukan jenis produk, stok, ekspedisi, metode pembayaran, retur, peran pengguna dan pajak. Jangan menganggap payment gateway sudah aktif. Sertakan validasi harga/stok di server serta penanganan pembayaran gagal dan pesanan duplikat.",
  },
  {
    id: "dashboard",
    name: "Dashboard internal",
    category: "Aplikasi",
    color: "#5d8dc9",
    icon: "layout",
    description: "Operasional bisnis dengan role dan data yang jelas.",
    brief:
      "Buat dashboard internal untuk menggantikan pencatatan manual. Perlu login, role admin dan staf, daftar data, pencarian/filter, formulir input, riwayat perubahan, serta ringkasan metrik. Jenis entitas, workflow persetujuan, permission tiap role, impor/ekspor dan sumber data perlu diklarifikasi. Sertakan state kosong/error, audit trail, backup dan kontrol akses server.",
  },
  {
    id: "portfolio",
    name: "Portfolio kreatif",
    category: "Personal",
    color: "#cb7189",
    icon: "sparkles",
    description: "Karya jadi pusat perhatian, inquiry jadi tujuan.",
    brief:
      "Buat portfolio profesional untuk kreator freelance. Halaman beranda editorial, kumpulan proyek/case study, profil, layanan, dan kontak. Fokus pada storytelling karya, performa gambar, navigasi mobile, SEO dan aksesibilitas. Aset dan testimonial hanya memakai materi asli yang disuplai klien. Sistem konten dan arah visual perlu diklarifikasi. Tidak perlu login pengunjung.",
  },
  {
    id: "saas",
    name: "SaaS starter",
    category: "Produk",
    color: "#9970c7",
    icon: "layers",
    description: "Rancang produk berlangganan sebelum menulis kode.",
    brief:
      "Rencanakan aplikasi SaaS dengan landing page, onboarding, workspace, fitur inti, dan pengaturan akun. Masalah spesifik yang diselesaikan dan fitur inti harus diklarifikasi dahulu. Perlu keputusan tenancy, role, billing, batas paket, data privacy dan deployment. Jangan menganggap subscription provider atau biaya sudah tersedia. Scope MVP harus dibatasi untuk validasi produk.",
  },
];
