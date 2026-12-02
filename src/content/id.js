// Semua teks tampilan (bahasa Indonesia; istilah teknis tetap bahasa Inggris, ditulis dengan <em>).
// Teks boleh berisi HTML sederhana (<em>, <strong>, <code>, <p>). Fungsi menerima `p` = parameter mesin
// dari engine.glb (bore, stroke, displacement_cc, compression_ratio, ...).

const n1 = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 1 });
const n0 = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 0 });

export const TEXT = {
  status: {
    loading: 'Memuat model mesin…',
    loadingPct: (pct) => `Memuat model mesin… ${pct}%`,
    ready: 'Seret untuk memutar · scroll/cubit untuk zoom · klik komponen untuk info',
    error: 'Model gagal dimuat. Coba muat ulang halaman.',
  },

  loader: {
    title: 'Menyiapkan gambar mesin',
    decoding: 'Merakit komponen…',
    error: 'Model gagal dimuat. Periksa koneksi lalu muat ulang halaman.',
  },

  controls: {
    play: 'Putar',
    pause: 'Jeda',
    angle: 'Sudut crank',
    speed: 'Kecepatan',
    cycle: 'Siklus 4 langkah',
    view: 'Tampilan',
    labels: 'Label',
    belt: 'Timing belt',
    housing: 'Blok mesin',
    resetView: 'Reset kamera',
    jumpTo: (name) => `Lompat ke langkah ${name}`,
  },

  panel: {
    stepOf: (i) => `Langkah ${i + 1} / 4`,
    deeper: 'Lebih dalam',
    back: '← Kembali ke siklus',
    partTag: 'Komponen',
    hint: 'Tip: klik bagian mesin atau labelnya untuk melihat fungsinya.',
    statusTitle: 'Keadaan saat ini',
    status: {
      piston: 'Piston',
      intake: 'Katup intake',
      exhaust: 'Katup exhaust',
      spark: 'Busi',
    },
    values: {
      down: 'turun ↓',
      up: 'naik ↑',
      open: 'buka',
      closed: 'tutup',
      on: 'menyala',
      off: '—',
      tdc: 'TDC',
      bdc: 'BDC',
    },
  },

  strokes: {
    intake: {
      name: 'Intake',
      id: 'Langkah hisap',
      short: 'I',
      summary: `<p>Piston bergerak <strong>turun</strong> dari <em>TDC</em> (titik mati atas) ke <em>BDC</em>
        (titik mati bawah). Katup <em>intake</em> terbuka sehingga <em>air-fuel mixture</em> — campuran udara
        dan bensin — terisap masuk ke silinder, mirip suntikan yang ditarik.</p>`,
      deeper: (p) => `<p>Turunnya piston membuat tekanan di dalam silinder sedikit lebih rendah dari udara luar,
        sehingga campuran mengalir masuk.</p>
        <p>Volume yang "disapu" piston disebut <em>displacement</em>:</p>
        <p class="formula">V<sub>d</sub> = π/4 × bore² × stroke = π/4 × ${n0(p.bore)}² × ${n0(p.stroke)} mm³ ≈ <strong>${n0(p.displacement_cc)} cc</strong></p>
        <p>Pada mesin sungguhan, katup intake membuka sedikit sebelum TDC dan menutup setelah BDC
        (<em>valve timing</em>) agar silinder terisi lebih penuh. Di model ini waktunya disederhanakan.</p>`,
    },
    compression: {
      name: 'Compression',
      id: 'Langkah kompresi',
      short: 'C',
      summary: `<p>Kedua katup <strong>tertutup</strong>. Piston naik dari <em>BDC</em> ke <em>TDC</em> dan
        memampatkan campuran ke ruang yang jauh lebih kecil, sehingga tekanan dan suhunya naik.
        Campuran yang dipadatkan akan terbakar jauh lebih kuat.</p>`,
      deeper: (p) => `<p>Perbandingan volume silinder terbesar (piston di BDC) dan terkecil (piston di TDC)
        disebut <em>compression ratio</em>:</p>
        <p class="formula">CR = (V<sub>d</sub> + V<sub>c</sub>) / V<sub>c</sub> = (${n0(p.displacement_cc)} + ${n1(p.clearance_cc)}) / ${n1(p.clearance_cc)} ≈ <strong>${n1(p.compression_ratio)} : 1</strong></p>
        <p>V<sub>c</sub> (<em>clearance volume</em>) adalah ruang yang tersisa di atas piston saat TDC.
        Mesin bensin umumnya 8–12 : 1. Kalau terlalu tinggi, campuran bisa terbakar sendiri sebelum
        waktunya (<em>knocking</em>).</p>`,
    },
    power: {
      name: 'Power',
      id: 'Langkah usaha',
      short: 'P',
      summary: `<p>Sesaat sebelum <em>TDC</em>, <em>spark plug</em> (busi) memercikkan api. Campuran terbakar sangat
        cepat (<em>combustion</em>), tekanan gas melonjak dan <strong>mendorong piston turun</strong> dengan kuat.
        Inilah satu-satunya langkah yang menghasilkan tenaga.</p>`,
      deeper: () => `<p>Busi menyala ±6° sebelum TDC (<em>spark advance</em>) karena api butuh waktu untuk merambat;
        tekanan puncak idealnya terjadi sedikit setelah TDC.</p>
        <p>Dorongan pada piston diteruskan <em>connecting rod</em> ke <em>crankshaft</em> dan diubah menjadi putaran.
        Tiga langkah lainnya "menumpang" energi putaran yang tersimpan di <em>flywheel</em>.</p>`,
    },
    exhaust: {
      name: 'Exhaust',
      id: 'Langkah buang',
      short: 'E',
      summary: `<p>Katup <em>exhaust</em> terbuka dan piston <strong>naik</strong> lagi, mendorong gas sisa
        pembakaran (<em>exhaust gas</em>) keluar menuju knalpot. Setelah itu siklus berulang dari langkah hisap.</p>`,
      deeper: () => `<p>Satu siklus lengkap = 4 langkah = <strong>2 putaran crankshaft (720°)</strong>.</p>
        <p>Setiap katup hanya membuka sekali per siklus, karena itu <em>camshaft</em> berputar setengah kecepatan
        crankshaft. Perhatikan pulley camshaft pada <em>timing belt</em> yang dua kali lebih besar dari pulley crankshaft.</p>`,
    },
  },

  // Komponen yang bisa diklik. `meshes` = nama node di engine.glb yang termasuk komponen ini.
  parts: {
    Piston: {
      meshes: ['Piston'],
      name: 'Piston',
      id: 'Torak',
      fn: `Bergerak naik-turun di dalam silinder. Menerima dorongan gas hasil pembakaran dan meneruskannya
        ke <em>connecting rod</em>.`,
      deeper: () => `Alur di sisi piston adalah tempat <em>piston rings</em>: cincin yang merapatkan celah dengan
        dinding silinder agar gas tidak bocor ke bawah dan oli tidak naik ke ruang bakar.`,
    },
    Piston_Pin: {
      meshes: ['Piston_Pin'],
      name: 'Piston Pin',
      id: 'Pena piston',
      fn: `Poros kecil yang menghubungkan piston dengan ujung atas <em>connecting rod</em>, sehingga rod bisa berayun.`,
    },
    Connecting_Rod: {
      meshes: ['Connecting_Rod'],
      name: 'Connecting Rod',
      id: 'Batang penghubung',
      fn: `Menghubungkan piston ke <em>crankshaft</em>. Meneruskan dorongan piston sambil berayun mengikuti putaran crankshaft.`,
      deeper: (p) => `Ujung atas disebut <em>small end</em>, ujung bawah <em>big end</em>. Panjang rod di model ini
        ${n0(p.conrod_length)} mm. Pasangan piston–rod–crank ini disebut mekanisme <em>slider-crank</em>.`,
    },
    Crankshaft: {
      meshes: ['Crankshaft'],
      name: 'Crankshaft',
      id: 'Poros engkol',
      fn: `Mengubah gerak naik-turun piston menjadi gerak putar. Putaran inilah yang akhirnya menggerakkan roda.`,
      deeper: (p) => `Jarak sumbu crankshaft ke <em>crank pin</em> = setengah <em>stroke</em> = ${n0(p.crank_radius)} mm.
        Bagian berat di seberang crank pin (<em>counterweight</em>) menyeimbangkan getaran.`,
    },
    Flywheel: {
      meshes: ['Flywheel'],
      name: 'Flywheel',
      id: 'Roda gila',
      fn: `Roda berat yang menyimpan energi putaran, sehingga mesin tetap berputar halus melewati tiga langkah
        yang tidak menghasilkan tenaga.`,
    },
    Camshaft: {
      meshes: ['Camshaft_Intake', 'Camshaft_Exhaust'],
      name: 'Camshaft',
      id: 'Poros nok',
      fn: `Berputar dan menekan katup dengan tonjolan (<em>cam lobe</em>) pada waktu yang tepat. Mesin ini memakai
        dua camshaft (<em>DOHC</em>): satu untuk katup intake, satu untuk katup exhaust.`,
      deeper: () => `Camshaft berputar setengah kecepatan crankshaft karena setiap katup hanya membuka sekali per
        siklus (2 putaran crankshaft).`,
    },
    Valve_Intake: {
      meshes: ['Valve_Intake'],
      name: 'Intake Valve',
      id: 'Katup masuk',
      fn: `Pintu masuk <em>air-fuel mixture</em> ke silinder. Terbuka saat langkah hisap, tertutup rapat pada langkah lainnya.`,
      deeper: () => `Katup intake biasanya dibuat lebih besar daripada katup exhaust agar campuran lebih mudah masuk.
        Bagian silinder di atas batang katup adalah <em>bucket tappet</em> yang ditekan cam lobe.`,
    },
    Valve_Exhaust: {
      meshes: ['Valve_Exhaust'],
      name: 'Exhaust Valve',
      id: 'Katup buang',
      fn: `Pintu keluar <em>exhaust gas</em>. Terbuka saat langkah buang agar gas sisa pembakaran bisa didorong keluar.`,
    },
    Valve_Spring: {
      meshes: ['Valve_Spring_Intake', 'Valve_Spring_Exhaust'],
      name: 'Valve Spring',
      id: 'Pegas katup',
      fn: `Menarik katup kembali menutup setelah ditekan camshaft. Perhatikan pegas memendek saat katup terbuka.`,
    },
    Spark_Plug: {
      meshes: ['Spark_Plug'],
      name: 'Spark Plug',
      id: 'Busi',
      fn: `Membuat percikan listrik untuk menyalakan campuran di akhir langkah kompresi.`,
      deeper: () => `Tegangan pengapian puluhan ribu volt melompati celah kecil antar-elektroda (sekitar 0,7–1 mm)
        dan menghasilkan percikan.`,
    },
    Timing_Belt: {
      meshes: ['Timing_Belt'],
      name: 'Timing Belt',
      id: 'Sabuk timing',
      fn: `Menghubungkan crankshaft dengan camshaft agar gerak katup selalu sinkron dengan posisi piston.`,
      deeper: () => `Pulley camshaft berdiameter 2× pulley crankshaft, sehingga camshaft berputar setengah kecepatan.
        Banyak mesin memakai rantai (<em>timing chain</em>) untuk fungsi yang sama.`,
    },
    Cylinder_Head: {
      meshes: ['Cylinder_Head'],
      name: 'Cylinder Head',
      id: 'Kepala silinder',
      fn: `Penutup atas silinder. Di dalamnya ada ruang bakar (<em>combustion chamber</em>), saluran masuk/buang,
        dudukan katup, dan lubang busi.`,
    },
    Cylinder_Block: {
      meshes: ['Cylinder_Block'],
      name: 'Cylinder Block',
      id: 'Blok silinder',
      fn: `Rumah utama mesin: berisi lubang silinder tempat piston bergerak dan ruang crankshaft (<em>crankcase</em>).`,
      deeper: (p) => `Diameter silinder (<em>bore</em>) ${n0(p.bore)} mm, jarak tempuh piston (<em>stroke</em>) ${n0(p.stroke)} mm.`,
    },
    Intake_Port: {
      meshes: ['Intake_Port'],
      name: 'Intake Port',
      id: 'Saluran masuk',
      fn: `Jalur masuk <em>air-fuel mixture</em> dari luar menuju katup intake.`,
    },
    Exhaust_Port: {
      meshes: ['Exhaust_Port'],
      name: 'Exhaust Port',
      id: 'Saluran buang',
      fn: `Jalur keluar <em>exhaust gas</em> dari katup exhaust menuju knalpot.`,
    },
    Combustion_Chamber: {
      meshes: ['Combustion_Gas', 'Combustion_Gas_Dome'],
      name: 'Combustion Chamber',
      id: 'Ruang bakar',
      fn: `Ruang di atas piston tempat campuran dimampatkan dan dibakar. Warnanya menunjukkan isi silinder:
        biru = <em>air-fuel mixture</em>, oranye = <em>combustion</em>, abu-abu = <em>exhaust gas</em>.`,
    },
  },
};
