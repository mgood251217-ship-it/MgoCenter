export const centerModules = [
    {
        path: "stores",
        title: "Toko",
        description: "Daftar cabang dan pengelolaan toko.",
        endpoint: "/stores",
        actions: [{ label: "Tambah Toko", path: "/stores" }],
    },
    {
        path: "users",
        title: "Pengguna",
        description: "Kelola pengguna dan akses toko.",
        endpoint: "/users",
        actions: [{ label: "Tambah Pengguna", path: "/users" }],
    },
    {
        path: "orders",
        title: "Pesanan",
        description: "Lihat dan kelola pesanan lintas toko.",
        endpoint: "/orders",
    },
    {
        path: "transactions",
        title: "Transaksi",
        description: "Riwayat pembayaran dan transaksi.",
        endpoint: "/payments",
        actions: [{ label: "Tambah Pembayaran", path: "/stores/1/payments" }],
    },
    {
        path: "finance",
        title: "Keuangan",
        description: "Laporan pemasukan dan pengeluaran.",
        endpoint: "/finance",
    },
    {
        path: "helpdesk",
        title: "Helpdesk",
        description: "Kelola tiket bantuan pengguna.",
        endpoint: "/helpdesk",
        actions: [
            { label: "Jawab Tiket", path: "/helpdesk/1/answer" },
            { label: "Ubah Status Tiket", path: "/helpdesk/1/status" },
        ],
    },
    {
        path: "login-activity",
        title: "Aktivitas Login",
        description: "Pantau aktivitas login administrator dan pengguna.",
        endpoint: "/login-activity",
    },
    {
        path: "administrator-access",
        title: "Akses Administrator",
        description: "Atur izin administrator Center.",
        endpoint: "/administrator-access",
        actions: [
            {
                label: "Simpan Akses Administrator",
                path: "/administrator-access",
            },
        ],
    },
    {
        path: "order",
        title: "Detail Pesanan",
        description: "Detail pesanan dan item.",
        endpoint: "/orders",
    },
    {
        path: "products",
        title: "Produk",
        description: "Katalog produk per toko.",
        endpoint: "/products",
    },
    {
        path: "global-finishings",
        title: "Finishing Global",
        description: "Katalog finishing global.",
        endpoint: "/global-finishings",
        actions: [
            { label: "Simpan Finishing Global", path: "/global-finishings" },
        ],
    },
    {
        path: "global-products",
        title: "Produk Global",
        description: "Katalog produk global.",
        endpoint: "/global-products",
        actions: [{ label: "Simpan Produk Global", path: "/global-products" }],
    },
    {
        path: "global-stocks",
        title: "Stok Global",
        description: "Stok dan mutasi global.",
        endpoint: "/global-stocks",
        actions: [
            {
                label: "Tambah Stok Global",
                path: "/stores/1/global-stocks/items",
            },
            {
                label: "Migrasi Stok Global",
                path: "/stores/1/global-stocks/migrate",
            },
        ],
    },
    {
        path: "global-stock-masters",
        title: "Master Stok",
        description: "Master barang stok global.",
        endpoint: "/global-stock-masters",
        actions: [
            { label: "Simpan Master Stok", path: "/global-stock-masters" },
        ],
    },
    {
        path: "product-history",
        title: "Riwayat Produk",
        description: "Riwayat perubahan produk.",
        endpoint: "/product-history",
    },
    {
        path: "activities",
        title: "Aktivitas",
        description: "Aktivitas stok dan perubahan data.",
        endpoint: "/activities",
    },
    {
        path: "price-tiers",
        title: "Tingkatan Harga",
        description: "Aturan tingkatan harga.",
        endpoint: "/price-tiers",
        actions: [
            { label: "Simpan Tingkatan Harga", path: "/stores/1/price-tiers" },
        ],
    },
    {
        path: "promotions",
        title: "Promosi",
        description: "Pengaturan promosi dan diskon.",
        endpoint: "/promotions",
        actions: [{ label: "Simpan Promosi", path: "/stores/1/promotions" }],
    },
    {
        path: "product-variants",
        title: "Varian Produk",
        description: "Varian dan komponen produk.",
        endpoint: "/product-variants",
        actions: [
            { label: "Simpan Varian", path: "/stores/1/product-variants" },
        ],
    },
    {
        path: "package-prices",
        title: "Harga Paket",
        description: "Aturan harga paket.",
        endpoint: "/package-prices",
        actions: [
            { label: "Simpan Harga Paket", path: "/stores/1/package-prices" },
        ],
    },
    {
        path: "laser-conversions",
        title: "Konversi Laser",
        description: "Aturan konversi print laser.",
        endpoint: "/laser-conversions",
        actions: [
            {
                label: "Simpan Konversi Laser",
                path: "/stores/1/laser-conversions",
            },
        ],
    },
    {
        path: "maklun",
        title: "Maklun",
        description: "Kelola pesanan dan file Maklun.",
        endpoint: "/maklun",
    },
    {
        path: "productions",
        title: "Produksi",
        description: "Ringkasan produksi.",
        endpoint: "/production",
    },
    {
        path: "analysis",
        title: "Analisis",
        description: "Analisis operasional.",
        endpoint: "/analysis",
    },
    {
        path: "tutorials",
        title: "Tutorial",
        description: "Pustaka tutorial Center.",
        endpoint: "/tutorials",
        actions: [{ label: "Tambah Tutorial", path: "/tutorials" }],
    },
    {
        path: "piutang",
        title: "Piutang",
        description: "Ringkasan piutang toko.",
        endpoint: "/analysis/receivables",
    },
    {
        path: "branch_check",
        title: "Pemeriksaan Cabang",
        description: "Pemeriksaan cabang dan checklist.",
        endpoint: "/branch-checks",
    },
    {
        path: "checklist_master",
        title: "Master Checklist",
        description: "Master checklist produksi.",
        endpoint: "/checklist-master",
        actions: [
            { label: "Simpan Checklist", path: "/checklist-master/branch" },
        ],
    },
    {
        path: "drive",
        title: "Drive",
        description: "File dan dokumen Center.",
        endpoint: "/drive/status",
        actions: [{ label: "Hubungkan Google Drive", path: "/drive/connect" }],
    },
];
