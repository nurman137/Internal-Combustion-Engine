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

  engines: {
    label: 'Mesin',
    motor: {
      button: 'Motor 1 silinder',
      title: 'Mesin motor 1 silinder — 4-tak, bensin',
      loading: 'Menyiapkan mesin motor',
    },
    car: {
      button: 'Mobil 4 silinder',
      title: 'Mesin mobil 4 silinder segaris — 1.500 cc, bensin',
      loading: 'Menyiapkan mesin mobil',
    },
    ship: {
      button: 'Kapal 6 silinder',
      title: 'Mesin kapal diesel 2-tak 6 silinder — 2.356 liter',
      loading: 'Menyiapkan mesin kapal',
    },
  },

  // Tabel perbandingan ketiga mesin. Angka tenaga, putaran & efisiensi = perkiraan umum kelas mesinnya.
  compare: {
    open: 'Bandingkan',
    close: 'Tutup',
    title: 'Perbandingan tiga mesin',
    intro: `<p>Ketiga mesin bekerja dengan prinsip yang sama — membakar bahan bakar di dalam silinder untuk mendorong
      piston — tetapi ukuran, siklus, dan cara menyalakannya sangat berbeda.</p>`,
    rows: [
      { label: 'Dipakai di', motor: 'Sepeda motor kecil', car: 'Mobil keluarga', ship: 'Kapal kargo / tanker' },
      { label: 'Konfigurasi', motor: '1 silinder', car: '4 silinder segaris', ship: '6 silinder segaris, <em>crosshead</em>' },
      { label: 'Siklus', motor: '4-tak (2 putaran)', car: '4-tak (2 putaran)', ship: '2-tak (1 putaran)' },
      { label: 'Bahan bakar', motor: 'Bensin', car: 'Bensin', ship: 'Solar / <em>heavy fuel oil</em>' },
      { label: 'Penyalaan', motor: 'Busi', car: 'Busi (<em>coil-on-plug</em>)', ship: 'Kompresi (diesel), tanpa busi' },
      { label: 'Kapasitas', motor: '98 cc', car: '1.497 cc', ship: '2.356 liter' },
      { label: 'Bore × stroke', motor: '50 × 50 mm', car: '75 × 84,7 mm', ship: '500 × 2.000 mm' },
      { label: '<em>Compression ratio</em>', motor: '9,3 : 1', car: '10,5 : 1', ship: '18,8 : 1' },
      { label: 'Putaran kerja', motor: '±8.000 rpm', car: '±6.000 rpm', ship: '±105 rpm' },
      { label: 'Tenaga', motor: '±6 kW (8 hp)', car: '±80 kW (107 hp)', ship: '±9.000 kW (12.000 hp)' },
      { label: 'Langkah usaha per putaran crankshaft', motor: '½', car: '2', ship: '6' },
      { label: 'Efisiensi termal (perkiraan)', motor: '±25 %', car: '±35 %', ship: '±50 %' },
      { label: 'Tinggi mesin', motor: '±0,3 m', car: '±0,6 m', ship: '±10 m' },
    ],
    lessons: `<h3>Yang bisa dipelajari dari tabel ini</h3>
      <ul>
        <li><strong>Lebih banyak silinder = putaran lebih halus.</strong> Mesin motor hanya mendapat dorongan setengah
          kali tiap putaran; mesin kapal enam kali.</li>
        <li><strong>Mesin 2-tak bekerja dua kali lebih sering</strong> daripada 4-tak dengan ukuran yang sama, karena
          setiap putaran adalah langkah usaha.</li>
        <li><strong>Diesel memakai <em>compression ratio</em> tinggi</strong> karena yang dimampatkan hanya udara —
          inilah salah satu alasan mesin diesel lebih hemat.</li>
        <li><strong>Besar dan pelan itu efisien.</strong> Mesin kapal mengubah sekitar separuh energi solar menjadi kerja,
          dua kali lipat mesin motor kecil.</li>
      </ul>`,
    note: 'Ketiga model di web ini fiktif (tidak meniru merek tertentu). Angka putaran, tenaga, dan efisiensi adalah perkiraan umum untuk kelas mesinnya.',
    active: 'sedang ditampilkan',
  },

  cylinders: {
    focusLabel: 'Silinder yang dijelaskan',
    short: (i) => `Silinder ${i}`,
    tableTitle: 'Firing order',
    firingOrder: (fo) => `Urutan menyala: ${fo}`,
    firingNote: (fo, n, interval) => `<p>Ke-${n} silinder bekerja bergiliran dengan selang ${interval}° putaran
      crankshaft, mengikuti <em>firing order</em> ${fo}. Dorongan ke crankshaft datang susul-menyusul sehingga
      putaran jauh lebih halus daripada mesin 1 silinder.</p>
      <p>Urutannya dipilih agar silinder yang menyala berurutan tidak bersebelahan, sehingga beban dan getaran
      tersebar merata di sepanjang crankshaft.</p>`,
    cylinderLabel: (i) => `Pilih silinder ${i}`,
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
    chain: 'Timing chain',
    housing: 'Blok mesin',
    resetView: 'Reset kamera',
    focus: 'Fokus silinder',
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
      ports: 'Scavenge ports',
      injection: 'Injektor',
    },
    values: {
      down: 'turun ↓',
      up: 'naik ↑',
      open: 'buka',
      closed: 'tutup',
      on: 'menyala',
      spraying: 'menyemprot',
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

  // Fase mesin diesel 2-tak (mesin kapal): satu siklus = satu putaran crankshaft (360°).
  // Sudut kejadian dihitung dari geometri model, jadi angkanya diambil dari parameter mesin `p`.
  strokesDiesel: {
    power: {
      name: 'Power',
      id: 'Pembakaran & usaha',
      short: 'P',
      summary: `<p>Tepat di sekitar <em>TDC</em>, <em>fuel injector</em> menyemprotkan solar ke udara yang sudah
        dimampatkan sampai sangat panas. Solar <strong>langsung terbakar sendiri</strong> tanpa busi
        (<em>compression ignition</em>). Tekanan gas mendorong piston turun.</p>`,
      deeper: (p) => `<p>Udara dimampatkan dengan <em>compression ratio</em> ±${n0(p.compression_ratio)} : 1 sehingga
        suhunya melewati 500 °C — di atas titik nyala sendiri solar. Karena itu mesin diesel tidak perlu busi.</p>
        <p>Pada mesin 2-tak, setiap putaran crankshaft menghasilkan satu langkah usaha di setiap silinder
        (mesin 4-tak: sekali tiap dua putaran).</p>`,
    },
    blowdown: {
      name: 'Exhaust',
      id: 'Buang (blowdown)',
      short: 'E',
      summary: `<p>Sebelum piston mencapai bawah, <em>exhaust valve</em> besar di atas silinder dibuka.
        Gas buang yang masih bertekanan tinggi <strong>menyembur keluar</strong> ke <em>exhaust receiver</em>
        dan memutar <em>turbocharger</em>.</p>`,
      deeper: (p) => `<p>Katup buang membuka ±${n0(p.exhaust_open_start)}° setelah TDC, sebelum <em>scavenge ports</em>
        terbuka (±${n0(p.ports_open)}°). Dengan begitu tekanan di silinder sudah turun saat udara bersih mulai
        masuk, sehingga gas buang tidak berbalik ke saluran udara.</p>`,
    },
    scavenge: {
      name: 'Scavenging',
      id: 'Pembilasan',
      short: 'S',
      summary: `<p>Piston turun melewati <em>scavenge ports</em> — deretan lubang di dinding bawah silinder.
        Udara bersih bertekanan dari <em>turbocharger</em> masuk dan <strong>mendorong sisa gas buang ke atas</strong>
        keluar lewat katup buang. Aliran searah dari bawah ke atas ini disebut <em>uniflow scavenging</em>.</p>`,
      deeper: (p) => `<p>Port terbuka dari ±${n0(p.ports_open)}° sampai ±${n0(p.ports_close)}° — ditentukan oleh posisi
        piston sendiri, tanpa katup. Katup buang menutup sedikit kemudian (±${n0(p.exhaust_open_end)}°).</p>
        <p>Pada mesin 2-tak kecil (sepeda motor lama), udara masuk lewat ruang engkol; mesin kapal memakai
        <em>turbocharger</em> dan <em>scavenge air receiver</em> sehingga oli dan udara terpisah.</p>`,
    },
    compression: {
      name: 'Compression',
      id: 'Kompresi',
      short: 'C',
      summary: `<p>Port sudah tertutup oleh piston dan katup buang menutup. Piston naik dan
        <strong>memampatkan udara</strong> sampai sangat panas, siap untuk semprotan solar berikutnya.</p>`,
      deeper: () => `<p>Yang dimampatkan hanya udara (bukan campuran udara-bahan bakar seperti mesin bensin),
        jadi tidak ada risiko campuran terbakar sebelum waktunya. Itulah sebabnya mesin diesel bisa memakai
        <em>compression ratio</em> jauh lebih tinggi — dan lebih hemat bahan bakar.</p>`,
    },
  },

  // Komponen yang bisa diklik. Node GLB tiap komponen ada di src/engines.js (per mesin).
  parts: {
    Piston: {
      name: 'Piston',
      id: 'Torak',
      fn: `Bergerak naik-turun di dalam silinder. Menerima dorongan gas hasil pembakaran dan meneruskannya
        ke <em>connecting rod</em>.`,
      deeper: () => `Alur di sisi piston adalah tempat <em>piston rings</em>: cincin yang merapatkan celah dengan
        dinding silinder agar gas tidak bocor ke bawah dan oli tidak naik ke ruang bakar.`,
    },
    Piston_Pin: {
      name: 'Piston Pin',
      id: 'Pena piston',
      fn: `Poros kecil yang menghubungkan piston dengan ujung atas <em>connecting rod</em>, sehingga rod bisa berayun.`,
    },
    Connecting_Rod: {
      name: 'Connecting Rod',
      id: 'Batang penghubung',
      fn: `Menghubungkan piston ke <em>crankshaft</em>. Meneruskan dorongan piston sambil berayun mengikuti putaran crankshaft.`,
      deeper: (p) => `Ujung atas disebut <em>small end</em>, ujung bawah <em>big end</em>. Panjang rod di model ini
        ${n0(p.conrod_length)} mm. Pasangan piston–rod–crank ini disebut mekanisme <em>slider-crank</em>.`,
    },
    Crankshaft: {
      name: 'Crankshaft',
      id: 'Poros engkol',
      fn: `Mengubah gerak naik-turun piston menjadi gerak putar. Putaran inilah yang akhirnya menggerakkan roda.`,
      deeper: (p) => `Jarak sumbu crankshaft ke <em>crank pin</em> = setengah <em>stroke</em> = ${n0(p.crank_radius)} mm.
        Bagian berat di seberang crank pin (<em>counterweight</em>) menyeimbangkan getaran.`,
    },
    Flywheel: {
      name: 'Flywheel',
      id: 'Roda gila',
      fn: `Roda berat yang menyimpan energi putaran, sehingga mesin tetap berputar halus melewati tiga langkah
        yang tidak menghasilkan tenaga.`,
    },
    Camshaft: {
      name: 'Camshaft',
      id: 'Poros nok',
      fn: `Berputar dan menekan katup dengan tonjolan (<em>cam lobe</em>) pada waktu yang tepat. Mesin ini memakai
        dua camshaft (<em>DOHC</em>): satu untuk katup intake, satu untuk katup exhaust.`,
      deeper: () => `Camshaft berputar setengah kecepatan crankshaft karena setiap katup hanya membuka sekali per
        siklus (2 putaran crankshaft).`,
    },
    Valve_Intake: {
      name: 'Intake Valve',
      id: 'Katup masuk',
      fn: `Pintu masuk <em>air-fuel mixture</em> ke silinder. Terbuka saat langkah hisap, tertutup rapat pada langkah lainnya.`,
      deeper: () => `Katup intake biasanya dibuat lebih besar daripada katup exhaust agar campuran lebih mudah masuk.
        Bagian silinder di atas batang katup adalah <em>bucket tappet</em> yang ditekan cam lobe.`,
    },
    Valve_Exhaust: {
      name: 'Exhaust Valve',
      id: 'Katup buang',
      fn: `Pintu keluar <em>exhaust gas</em>. Terbuka saat langkah buang agar gas sisa pembakaran bisa didorong keluar.`,
    },
    Valve_Spring: {
      name: 'Valve Spring',
      id: 'Pegas katup',
      fn: `Menarik katup kembali menutup setelah ditekan camshaft. Perhatikan pegas memendek saat katup terbuka.`,
    },
    Spark_Plug: {
      name: 'Spark Plug',
      id: 'Busi',
      fn: `Membuat percikan listrik untuk menyalakan campuran di akhir langkah kompresi.`,
      deeper: () => `Tegangan pengapian puluhan ribu volt melompati celah kecil antar-elektroda (sekitar 0,7–1 mm)
        dan menghasilkan percikan.`,
    },
    Timing_Belt: {
      name: 'Timing Belt',
      id: 'Sabuk timing',
      fn: `Menghubungkan crankshaft dengan camshaft agar gerak katup selalu sinkron dengan posisi piston.`,
      deeper: () => `Pulley camshaft berdiameter 2× pulley crankshaft, sehingga camshaft berputar setengah kecepatan.
        Banyak mesin memakai rantai (<em>timing chain</em>) untuk fungsi yang sama.`,
    },
    Cylinder_Head: {
      name: 'Cylinder Head',
      id: 'Kepala silinder',
      fn: `Penutup atas silinder. Di dalamnya ada ruang bakar (<em>combustion chamber</em>), saluran masuk/buang,
        dudukan katup, dan lubang busi.`,
    },
    Cylinder_Block: {
      name: 'Cylinder Block',
      id: 'Blok silinder',
      fn: `Rumah utama mesin: berisi lubang silinder tempat piston bergerak dan ruang crankshaft (<em>crankcase</em>).`,
      deeper: (p) => `Diameter silinder (<em>bore</em>) ${n0(p.bore)} mm, jarak tempuh piston (<em>stroke</em>) ${n0(p.stroke)} mm.`,
    },
    Intake_Port: {
      name: 'Intake Port',
      id: 'Saluran masuk',
      fn: `Jalur masuk <em>air-fuel mixture</em> dari luar menuju katup intake.`,
    },
    Exhaust_Port: {
      name: 'Exhaust Port',
      id: 'Saluran buang',
      fn: `Jalur keluar <em>exhaust gas</em> dari katup exhaust menuju knalpot.`,
    },
    Ignition_Coil: {
      name: 'Ignition Coil',
      id: 'Koil pengapian',
      fn: `Menaikkan tegangan aki 12 volt menjadi puluhan ribu volt untuk busi. Pada sistem <em>coil-on-plug</em>
        setiap busi punya koil sendiri yang terpasang langsung di atasnya.`,
      deeper: () => `Komputer mesin (<em>ECU</em>) mengatur kapan setiap koil melepaskan tegangan, sesuai
        <em>firing order</em> dan putaran mesin.`,
    },
    Injector: {
      name: 'Fuel Injector',
      id: 'Injektor bahan bakar',
      fn: `Menyemprotkan bensin dalam bentuk kabut halus ke saluran masuk, tepat di belakang katup intake
        (<em>port injection</em>). Di sana bensin bercampur dengan udara sebelum masuk ke silinder.`,
      deeper: () => `Banyaknya bensin diatur lewat lamanya injektor terbuka (hitungan milidetik) oleh <em>ECU</em>,
        berdasarkan jumlah udara yang masuk, agar perbandingan udara dan bensin tetap tepat (sekitar 14,7 : 1).`,
    },
    Fuel_Rail: {
      name: 'Fuel Rail',
      id: 'Pipa distribusi bensin',
      fn: `Pipa yang menyalurkan bensin bertekanan dari pompa ke keempat injektor sekaligus.`,
    },
    Throttle_Body: {
      name: 'Throttle Body',
      id: 'Katup gas',
      fn: `Pintu masuk udara ke mesin. Di dalamnya ada katup kupu-kupu (<em>throttle plate</em>) yang membuka
        makin lebar saat pedal gas diinjak — makin banyak udara, makin banyak bensin, makin besar tenaga.`,
    },
    Intake_Manifold: {
      name: 'Intake Manifold',
      id: 'Saluran masuk bersama',
      fn: `Ruang penampung udara (<em>plenum</em>) yang membagi udara dari throttle body ke keempat silinder
        melalui empat saluran (<em>runner</em>).`,
    },
    Exhaust_Manifold: {
      name: 'Exhaust Manifold',
      id: 'Saluran buang bersama',
      fn: `Mengumpulkan gas buang dari keempat silinder menjadi satu saluran menuju knalpot
        (melewati <em>catalytic converter</em> pada mobil sungguhan).`,
    },
    Timing_Chain: {
      name: 'Timing Chain',
      id: 'Rantai timing',
      fn: `Rantai yang menghubungkan crankshaft dengan kedua camshaft agar katup selalu membuka tepat waktu.
        Sprocket camshaft 2× lebih besar, sehingga camshaft berputar setengah kecepatan crankshaft.`,
      deeper: () => `Rantai lebih awet daripada sabuk karet (<em>timing belt</em>). Bagian di sampingnya adalah
        <em>chain guide</em> yang menjaga rantai tetap tegang dan tidak bergetar.`,
    },
    // --- Mesin kapal diesel 2-tak ---------------------------------------------------------
    Piston_Ship: {
      name: 'Piston',
      id: 'Torak',
      fn: `Menerima dorongan gas pembakaran. Pada mesin kapal, piston tidak langsung tersambung ke connecting rod,
        melainkan ke <em>piston rod</em> lurus yang turun sampai ke <em>crosshead</em>.`,
      deeper: (p) => `Diameter ${n0(p.bore)} mm dengan langkah ${n0(p.stroke)} mm — satu silinder berisi
        ±${n0(p.displacement_cyl_cc / 1000)} liter, kira-kira ${n0(p.displacement_cyl_cc / 98)} kali isi silinder
        mesin motor 100 cc.`,
    },
    Piston_Rod: {
      name: 'Piston Rod',
      id: 'Batang piston',
      fn: `Batang lurus yang menghubungkan piston dengan <em>crosshead</em>. Karena selalu bergerak tegak lurus,
        ia bisa melewati dinding pemisah (<em>stuffing box</em>) yang memisahkan ruang silinder dari ruang crankshaft.`,
    },
    Crosshead: {
      name: 'Crosshead',
      id: 'Kepala silang',
      fn: `Sambungan geser antara piston rod dan connecting rod. Sepatunya meluncur pada rel pemandu (<em>guide</em>),
        sehingga dorongan menyamping dari connecting rod ditahan rel — bukan oleh piston dan dinding silinder.`,
      deeper: () => `Dengan crosshead, piston hanya bergerak lurus naik-turun. Akibatnya keausan liner kecil, langkah
        piston bisa sangat panjang, dan oli ruang crankshaft tidak tercampur kotoran pembakaran.`,
    },
    Connecting_Rod_Ship: {
      name: 'Connecting Rod',
      id: 'Batang penghubung',
      fn: `Menghubungkan <em>crosshead</em> dengan crankshaft dan mengubah gerak naik-turun menjadi putaran.`,
      deeper: (p) => `Panjangnya ${n1(p.conrod_length / 1000)} m — lebih panjang dari tinggi orang dewasa.`,
    },
    Propeller: {
      name: 'Propeller',
      id: 'Baling-baling',
      fn: `Tersambung <strong>langsung</strong> ke crankshaft lewat poros (<em>propeller shaft</em>), tanpa gearbox.
        Mesin berputar pelan dan baling-baling besar ikut berputar dengan kecepatan yang sama.`,
      deeper: (p) => `Putaran mesin hanya ±${n0(p.rpm_nominal)} rpm (mesin mobil ±6.000 rpm).
        Diameter baling-baling ±${n1((2 * p.propeller_radius) / 1000)} m. Putaran rendah membuat
        baling-baling besar bekerja efisien. Untuk mundur, mesin dihentikan lalu dijalankan berputar ke arah sebaliknya.`,
    },
    Camshaft_Ship: {
      name: 'Camshaft',
      id: 'Poros nok',
      fn: `Berputar satu kali setiap putaran crankshaft (siklus 2-tak) dan menekan pompa hidrolik untuk membuka
        katup buang tiap silinder pada waktunya.`,
      deeper: () => `Mesin kapal modern banyak yang tidak memakai camshaft lagi: katup dan injeksi diatur komputer
        lewat sistem hidrolik elektronik, sehingga waktunya bisa diubah sesuai beban.`,
    },
    Hydraulic_System: {
      name: 'Exhaust Valve Actuator',
      id: 'Pompa & pipa hidrolik katup buang',
      fn: `Setiap lobe camshaft menekan pompa oli; tekanan oli dialirkan lewat pipa ke aktuator di atas
        cylinder cover yang mendorong katup buang membuka. Katup ditutup kembali oleh pegas udara.`,
    },
    Valve_Exhaust_Ship: {
      name: 'Exhaust Valve',
      id: 'Katup buang',
      fn: `Satu katup besar di tengah cylinder cover. Membuka sebelum piston mencapai bawah agar gas buang keluar,
        lalu tetap terbuka selama udara bilas mendorong sisa gas ke atas.`,
      deeper: (p) => `Membuka ±${n0(p.exhaust_open_start)}° dan menutup ±${n0(p.exhaust_open_end)}° setelah TDC.
        Mesin ini tidak punya katup masuk — udara masuk lewat <em>scavenge ports</em>.`,
    },
    Injector_Diesel: {
      name: 'Fuel Injector',
      id: 'Injektor solar',
      fn: `Menyemprotkan solar bertekanan sangat tinggi langsung ke ruang bakar tepat di sekitar TDC. Setiap silinder
        punya dua injektor agar semprotan merata.`,
      deeper: () => `Tekanan injeksi mencapai ratusan bar sehingga solar pecah menjadi kabut sangat halus dan langsung
        terbakar oleh udara panas hasil kompresi — tanpa busi. Mesin kapal besar sering memakai bahan bakar berat
        (<em>heavy fuel oil</em>) yang dipanaskan dulu agar encer.`,
    },
    Cylinder_Liner: {
      name: 'Cylinder Liner',
      id: 'Selongsong silinder',
      fn: `Tabung tempat piston bergerak. Di bagian bawahnya ada deretan lubang miring (<em>scavenge ports</em>)
        tempat udara bilas masuk saat piston turun melewatinya.`,
      deeper: (p) => `Port terbuka sekitar ${n0(p.ports_open)}° dan tertutup ${n0(p.ports_close)}° setelah TDC —
        dibuka-tutup oleh piston itu sendiri, tanpa katup.`,
    },
    Cylinder_Cover: {
      name: 'Cylinder Cover',
      id: 'Tutup silinder',
      fn: `Penutup atas silinder yang menahan tekanan pembakaran. Di dalamnya ada dudukan katup buang, dua injektor,
        dan katup udara start (<em>starting air valve</em>) untuk memutar mesin saat dihidupkan.`,
    },
    Timing_Chain_Ship: {
      name: 'Timing Chain',
      id: 'Rantai timing',
      fn: `Menghubungkan crankshaft dengan camshaft. Kedua sprocket sama besar, jadi camshaft berputar sama cepat
        dengan crankshaft — sesuai siklus 2-tak yang selesai dalam satu putaran.`,
    },
    Bedplate: {
      name: 'Bedplate',
      id: 'Pelat dasar',
      fn: `Fondasi mesin yang dibaut ke lambung kapal. Menopang crankshaft lewat bantalan utama dan menampung
        <em>thrust bearing</em> yang meneruskan dorongan baling-baling ke badan kapal.`,
    },
    Frame_Box: {
      name: 'Frame Box',
      id: 'Rangka',
      fn: `Rangka di atas bedplate yang memuat rel pemandu (<em>guide</em>) crosshead dan menyangga bagian silinder.`,
    },
    Cylinder_Frame: {
      name: 'Cylinder Frame',
      id: 'Rangka silinder & ruang udara bilas',
      fn: `Rumah keenam liner. Ruang di dalamnya terisi udara bilas bertekanan yang siap masuk ke scavenge ports.
        Dinding bawahnya memisahkan ruang ini dari ruang crankshaft.`,
    },
    Scavenge_Air_Receiver: {
      name: 'Scavenge Air Receiver',
      id: 'Tabung udara bilas',
      fn: `Tabung besar penampung udara bertekanan dari turbocharger (setelah didinginkan) yang dibagikan ke semua
        silinder.`,
    },
    Exhaust_Receiver: {
      name: 'Exhaust Receiver',
      id: 'Tabung gas buang',
      fn: `Mengumpulkan gas buang dari keenam katup buang lalu mengalirkannya ke turbin turbocharger.`,
    },
    Turbocharger: {
      name: 'Turbocharger',
      id: 'Turbocharger',
      fn: `Gas buang memutar turbin; turbin memutar kompresor di poros yang sama untuk meniupkan udara bertekanan ke
        mesin. Rotornya berputar ribuan rpm — jauh lebih cepat dari crankshaft.`,
      deeper: () => `Energi gas buang yang biasanya terbuang dipakai lagi untuk memadatkan udara. Lebih banyak udara
        berarti lebih banyak solar bisa dibakar per putaran — tenaga naik tanpa memperbesar mesin.`,
    },
    Air_Cooler: {
      name: 'Air Cooler',
      id: 'Pendingin udara',
      fn: `Mendinginkan udara yang panas setelah dipadatkan kompresor. Udara dingin lebih padat, sehingga lebih
        banyak oksigen masuk ke silinder.`,
    },
    Human_Scale: {
      name: 'Skala: manusia 1,75 m',
      id: 'Pembanding ukuran',
      fn: `Siluet orang dewasa setinggi 1,75 m. Mesin kapal ini setinggi rumah tiga lantai.`,
    },
    Combustion_Chamber_Diesel: {
      name: 'Combustion Chamber',
      id: 'Ruang bakar',
      fn: `Ruang di atas piston. Warnanya menunjukkan isinya: biru pucat = udara bersih, kuning = semprotan solar,
        oranye = <em>combustion</em>, abu-abu = <em>exhaust gas</em>.`,
    },

    Combustion_Chamber: {
      name: 'Combustion Chamber',
      id: 'Ruang bakar',
      fn: `Ruang di atas piston tempat campuran dimampatkan dan dibakar. Warnanya menunjukkan isi silinder:
        biru = <em>air-fuel mixture</em>, oranye = <em>combustion</em>, abu-abu = <em>exhaust gas</em>.`,
    },
  },
};
