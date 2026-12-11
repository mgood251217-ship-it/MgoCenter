import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import useAuth from '../auth/useAuth'
import Button from '../components/Button/Button'
import PageHeader from '../components/PageHeader/PageHeader'
import './ProductsPage.css'

const emptyProduct = {
  name: '',
  category_id: '',
  unit_type: 'PCS',
  track_stock: true,
  price: '0',
  stock: '0',
}

const emptyFinishing = {
  name: '',
  category_id: '',
  unit_type: 'PCS',
  track_stock: true,
  price: '0',
  stock: '0',
}

const emptyCategory = { name: '' }

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0)
}

function tracksStock(row) {
  return row.track_stock != null
    ? Number(row.track_stock) === 1
    : row.unit_type !== '~'
}

function normalizeUnit(unit) {
  return { M2: 'M', CM2: 'CM', '~': 'PCS' }[unit] || unit || 'PCS'
}

function productForm(row) {
  return {
    name: row.name || '',
    category_id: row.category_id || '',
    unit_type: normalizeUnit(row.unit_type),
    track_stock: tracksStock(row),
    price: row.price ?? '0',
    stock: row.stock ?? '0',
  }
}

function buildQuery(storeId, filters) {
  const query = new URLSearchParams()
  if (storeId) query.set('store_id', storeId)
  if (filters.category_id) query.set('category_id', filters.category_id)
  if (filters.search) query.set('search', filters.search)
  query.set('limit', filters.limit)
  query.set('page', filters.page)
  return query.toString()
}

export default function ProductsPage() {
  const { administrator } = useAuth()
  const [data, setData] = useState({
    stores: [],
    current_store_id: null,
    categories: [],
    products: [],
    finishings: [],
    current_page: 1,
    total_pages: 1,
    total_items: 0,
  })
  const [storeId, setStoreId] = useState('')
  const [filters, setFilters] = useState({
    category_id: '0',
    search: '',
    limit: '25',
    page: '1',
  })
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [productFormVisible, setProductFormVisible] = useState(false)
  const [finishingFormVisible, setFinishingFormVisible] = useState(false)
  const [categoryFormVisible, setCategoryFormVisible] = useState(false)
  const [editingProductId, setEditingProductId] = useState(null)
  const [editingFinishingId, setEditingFinishingId] = useState(null)
  const [product, setProduct] = useState(emptyProduct)
  const [finishing, setFinishing] = useState(emptyFinishing)
  const [category, setCategory] = useState(emptyCategory)
  const allAccess = administrator?.access === 'ALL'

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await api.get(`/products?${buildQuery(storeId, filters)}`)
      setData(result)
      setStoreId((current) =>
        current || String(result.current_store_id || '')
      )
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [storeId, filters])

  useEffect(() => {
    let active = true
    api
      .get(`/products?${buildQuery(storeId, filters)}`)
      .then((result) => {
        if (!active) return
        setData(result)
        setStoreId((current) =>
          current || String(result.current_store_id || '')
        )
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [storeId, filters])

  function updateFilters(updater) {
    setLoading(true)
    setFilters(updater)
  }

  function changeStore(event) {
    setLoading(true)
    setStoreId(event.target.value)
    updateFilters((current) => ({
      ...current,
      category_id: '0',
      page: '1',
    }))
  }

  function changeCategory(event) {
    updateFilters((current) => ({
      ...current,
      category_id: event.target.value,
      page: '1',
    }))
  }

  function submitSearch(event) {
    event.preventDefault()
    updateFilters((current) => ({
      ...current,
      search: search.trim(),
      page: '1',
    }))
  }

  function openProduct(row = null) {
    setEditingProductId(row?.product_id || null)
    setProduct(row ? productForm(row) : emptyProduct)
    setProductFormVisible(true)
  }

  function openFinishing(row = null) {
    setEditingFinishingId(row?.finishing_id || null)
    setFinishing(row ? productForm(row) : emptyFinishing)
    setFinishingFormVisible(true)
  }

  async function submitProductForm(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const path = editingProductId
        ? `/stores/${storeId}/products/${editingProductId}/update`
        : `/stores/${storeId}/products`
      await api.post(path, {
        ...product,
        category_id: product.category_id || null,
        track_stock: product.track_stock ? 1 : 0,
      })
      setMessage(editingProductId ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.')
      setProductFormVisible(false)
      await loadProducts()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  async function submitFinishingForm(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const path = editingFinishingId
        ? `/stores/${storeId}/finishings/${editingFinishingId}/update`
        : `/stores/${storeId}/finishings`
      await api.post(path, {
        ...finishing,
        category_id: finishing.category_id || null,
        track_stock: finishing.track_stock ? 1 : 0,
      })
      setMessage(
        editingFinishingId
          ? 'Finishing berhasil diperbarui.'
          : 'Finishing berhasil ditambahkan.'
      )
      setFinishingFormVisible(false)
      await loadProducts()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  async function submitCategoryForm(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await api.post(`/stores/${storeId}/categories`, category)
      setMessage('Kategori berhasil ditambahkan.')
      setCategoryFormVisible(false)
      setCategory(emptyCategory)
      await loadProducts()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteItem(type, id) {
    if (!window.confirm(`Hapus ${type} ini?`)) return
    setError('')
    setMessage('')
    try {
      await api.post(`/stores/${storeId}/${type}s/${id}/delete`, {})
      setMessage(`${type === 'product' ? 'Produk' : 'Finishing'} berhasil dihapus.`)
      await loadProducts()
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function deleteCategoryItem(categoryId) {
    if (!window.confirm('Hapus kategori ini?')) return
    setError('')
    setMessage('')
    try {
      await api.post(`/stores/${storeId}/categories/${categoryId}/delete`, {})
      setMessage('Kategori berhasil dihapus.')
      await loadProducts()
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function refreshCache() {
    setError('')
    setMessage('')
    try {
      await api.post('/products/refresh-cache', { scope: 'all' })
      setMessage('Cache semua cabang berhasil diperbarui.')
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function refreshStoreCache() {
    setError('')
    setMessage('')
    try {
      await api.post(`/stores/${storeId}/products/refresh-cache`, {})
      setMessage('Cache toko berhasil diperbarui.')
    } catch (cause) {
      setError(cause.message)
    }
  }

  const currentStore = data.stores.find(
    (store) => String(store.store_id) === String(storeId)
  )

  return (
    <div>
      <PageHeader
        title="Data Produk & Finishing"
        actions={
          <>
            {allAccess ? (
              <>
                <Button variant="secondary" onClick={refreshCache}>
                  Update Cache Semua Cabang
                </Button>
                {storeId ? (
                  <Button variant="secondary" onClick={refreshStoreCache}>
                    Update Cache
                  </Button>
                ) : null}
              </>
            ) : null}
            {storeId ? (
              <>
                <Link
                  className="button button-secondary"
                  to={`/price-tiers?store_id=${storeId}&category_id=${filters.category_id}`}
                >
                  Harga Bertingkat
                </Link>
                <Link
                  className="button button-secondary"
                  to={`/promotions?store_id=${storeId}&category_id=${filters.category_id}`}
                >
                  Promo Beli Gratis
                </Link>
                <Link
                  className="button button-secondary"
                  to={`/product-variants?store_id=${storeId}&category_id=${filters.category_id}`}
                >
                  Varian Produk
                </Link>
                <Link
                  className="button button-secondary"
                  to={`/package-prices?store_id=${storeId}`}
                >
                  Harga Paket
                </Link>
                <Link
                  className="button button-secondary"
                  to={`/laser-conversions?store_id=${storeId}`}
                >
                  Konversi Print Laser
                </Link>
                <Button onClick={() => setCategoryFormVisible(true)}>
                  Tambah Kategori
                </Button>
                <Button onClick={() => openProduct()}>
                  Tambah Produk
                </Button>
                <Button variant="success" onClick={() => openFinishing()}>
                  Tambah Finishing
                </Button>
              </>
            ) : null}
          </>
        }
      />
      {message ? <p className="page-success">{message}</p> : null}
      {error ? <p className="page-error" role="alert">{error}</p> : null}

      <section className="product-filter-card">
        <form onSubmit={submitSearch}>
          <label htmlFor="product-store">Pilih Toko</label>
          <select id="product-store" value={storeId} onChange={changeStore}>
            {!data.stores.length ? (
              <option value="">Tidak ada toko tersedia</option>
            ) : null}
            {data.stores.map((store) => (
              <option key={store.store_id} value={store.store_id}>
                {store.name}
              </option>
            ))}
          </select>
          <label htmlFor="product-category">Kategori</label>
          <select
            id="product-category"
            value={filters.category_id}
            onChange={changeCategory}
          >
            <option value="0">Semua Kategori</option>
            {data.categories.map((item) => (
              <option key={item.category_id} value={item.category_id}>
                {item.name}
              </option>
            ))}
          </select>
          <label htmlFor="product-search">Cari Data</label>
          <input
            id="product-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Ketik nama produk, varian, atau finishing..."
          />
          <label htmlFor="product-limit">Tampilkan (Produk)</label>
          <select
            id="product-limit"
            value={filters.limit}
            onChange={(event) =>
              updateFilters((current) => ({
                ...current,
                limit: event.target.value,
                page: '1',
              }))
            }
          >
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
          </select>
          <Button type="submit">Cari</Button>
        </form>
      </section>

      {productFormVisible ? (
        <section className="product-form-card">
          <h2>{editingProductId ? 'Edit Produk' : 'Tambah Produk Baru'}</h2>
          <form onSubmit={submitProductForm}>
            <label htmlFor="product-name">Nama Produk</label>
            <input
              id="product-name"
              value={product.name}
              onChange={(event) =>
                setProduct({ ...product, name: event.target.value })
              }
              required
            />
            <label htmlFor="product-form-category">Kategori</label>
            <select
              id="product-form-category"
              value={product.category_id}
              onChange={(event) =>
                setProduct({ ...product, category_id: event.target.value })
              }
            >
              <option value="">-- Tanpa Kategori --</option>
              {data.categories.map((item) => (
                <option key={item.category_id} value={item.category_id}>
                  {item.name}
                </option>
              ))}
            </select>
            <label htmlFor="product-unit">Satuan</label>
            <select
              id="product-unit"
              value={product.unit_type}
              onChange={(event) =>
                setProduct({ ...product, unit_type: event.target.value })
              }
            >
              <option value="PCS">PCS</option>
              <option value="MENIT">MENIT</option>
              <option value="KG">KG</option>
              <option value="M">M</option>
              <option value="CM">CM</option>
            </select>
            <label htmlFor="product-price">Harga Jual (Rp)</label>
            <input
              id="product-price"
              type="number"
              min="0"
              step="0.01"
              value={product.price}
              onChange={(event) =>
                setProduct({ ...product, price: event.target.value })
              }
              required
            />
            <label htmlFor="product-stock">Stok</label>
            <input
              id="product-stock"
              type="number"
              step="0.0001"
              value={product.stock}
              onChange={(event) =>
                setProduct({ ...product, stock: event.target.value })
              }
              required
            />
            <label className="product-checkbox">
              <input
                type="checkbox"
                checked={product.track_stock}
                onChange={(event) =>
                  setProduct({ ...product, track_stock: event.target.checked })
                }
              />
              Kelola stok
            </label>
            <div className="product-form-actions">
              <Button type="submit" loading={saving}>
                {editingProductId ? 'Simpan Perubahan' : 'Simpan Produk'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setProductFormVisible(false)}
              >
                Batal
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {finishingFormVisible ? (
        <section className="product-form-card">
          <h2>
            {editingFinishingId ? 'Edit Finishing' : 'Tambah Finishing Baru'}
          </h2>
          <form onSubmit={submitFinishingForm}>
            <label htmlFor="finishing-name">Nama Finishing</label>
            <input
              id="finishing-name"
              value={finishing.name}
              onChange={(event) =>
                setFinishing({ ...finishing, name: event.target.value })
              }
              required
            />
            <label htmlFor="finishing-category">Kategori</label>
            <select
              id="finishing-category"
              value={finishing.category_id}
              onChange={(event) =>
                setFinishing({ ...finishing, category_id: event.target.value })
              }
            >
              <option value="">-- Tanpa Kategori --</option>
              {data.categories.map((item) => (
                <option key={item.category_id} value={item.category_id}>
                  {item.name}
                </option>
              ))}
            </select>
            <label htmlFor="finishing-unit">Satuan</label>
            <select
              id="finishing-unit"
              value={finishing.unit_type}
              onChange={(event) =>
                setFinishing({ ...finishing, unit_type: event.target.value })
              }
            >
              <option value="PCS">PCS</option>
              <option value="MENIT">MENIT</option>
              <option value="KG">KG</option>
              <option value="M">M</option>
              <option value="CM">CM</option>
            </select>
            <label htmlFor="finishing-price">Harga Jual (Rp)</label>
            <input
              id="finishing-price"
              type="number"
              min="0"
              step="0.01"
              value={finishing.price}
              onChange={(event) =>
                setFinishing({ ...finishing, price: event.target.value })
              }
              required
            />
            <label htmlFor="finishing-stock">Stok</label>
            <input
              id="finishing-stock"
              type="number"
              step="0.0001"
              value={finishing.stock}
              onChange={(event) =>
                setFinishing({ ...finishing, stock: event.target.value })
              }
              required
            />
            <label className="product-checkbox">
              <input
                type="checkbox"
                checked={finishing.track_stock}
                onChange={(event) =>
                  setFinishing({
                    ...finishing,
                    track_stock: event.target.checked,
                  })
                }
              />
              Kelola stok
            </label>
            <div className="product-form-actions">
              <Button type="submit" loading={saving}>
                {editingFinishingId ? 'Simpan Perubahan' : 'Simpan Finishing'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setFinishingFormVisible(false)}
              >
                Batal
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {categoryFormVisible ? (
        <section className="product-form-card">
          <h2>Tambah Kategori</h2>
          <form onSubmit={submitCategoryForm}>
            <label htmlFor="category-name">Nama Kategori</label>
            <input
              id="category-name"
              value={category.name}
              onChange={(event) => setCategory({ name: event.target.value })}
              required
            />
            <div className="product-form-actions">
              <Button type="submit" loading={saving}>
                Simpan Kategori
              </Button>
              <Button
                variant="secondary"
                onClick={() => setCategoryFormVisible(false)}
              >
                Batal
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {loading ? <p className="page-loading">Memuat katalog...</p> : null}
      {!loading ? (
        <>
          <section className="product-table-card" id="daftar-produk">
            <header>
              <h2>Daftar Produk</h2>
              <span>
                {currentStore?.name || 'Toko'} · {data.total_items} produk
              </span>
            </header>
            <div className="product-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>ID Produk</th>
                    <th>Kategori</th>
                    <th>Nama Produk</th>
                    <th>Master Produk</th>
                    <th>Harga</th>
                    <th>Stok</th>
                    <th>Varian</th>
                    <th>Item Order</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.length ? (
                    data.products.map((row, index) => (
                      <tr key={row.product_id}>
                        <td>
                          {(Number(data.current_page) - 1) *
                            Number(data.limit) +
                            index +
                            1}
                        </td>
                        <td>{row.product_id}</td>
                        <td>
                          <span className="category-badge">
                            {row.category || 'Tanpa Kategori'}
                          </span>
                        </td>
                        <td>
                          <strong>{row.name}</strong>
                          {row.unit_type && row.unit_type !== '~' ? (
                            <small> ({row.unit_type})</small>
                          ) : null}
                        </td>
                        <td>
                          {row.global_product ? (
                            <>
                              <strong>{row.global_product.global_name}</strong>
                              <small>
                                Maklun: {formatRupiah(row.global_product.reasonable_price)}
                                <br />
                                Kegagalan:{' '}
                                {data.global_failure_prices_ready
                                  ? formatRupiah(row.global_product.failed_price)
                                  : 'Belum disiapkan'}
                              </small>
                            </>
                          ) : (
                            <small className="product-warning">
                              {!data.global_products_ready
                                ? 'Belum disiapkan'
                                : row.global_product_id
                                  ? 'Master tidak tersedia'
                                  : 'Belum terhubung'}
                            </small>
                          )}
                        </td>
                        <td>{formatRupiah(row.price)}</td>
                        <td>
                          {tracksStock(row)
                            ? formatNumber(row.stock)
                            : 'Tanpa batas'}
                        </td>
                        <td>{formatNumber(row.variant_count)}</td>
                        <td>{formatNumber(row.order_item_count)}</td>
                        <td>
                          <div className="product-row-actions">
                            <Button
                              variant="secondary"
                              onClick={() => openProduct(row)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              onClick={() => deleteItem('product', row.product_id)}
                            >
                              Hapus
                            </Button>
                            <Link
                              className="button button-secondary"
                              to={`/product-variants?store_id=${storeId}&category_id=${row.category_id || 0}&product_id=${row.product_id}`}
                            >
                              Edit Varian
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="10" className="product-empty">
                        Tidak ada produk ditemukan
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {data.total_pages > 1 ? (
              <div className="product-pagination">
                <span>Menampilkan total {formatNumber(data.total_items)} produk</span>
                <div>
                  <Button
                    variant="secondary"
                    disabled={Number(data.current_page) <= 1}
                    onClick={() =>
                      updateFilters((current) => ({
                        ...current,
                        page: String(Number(current.page) - 1),
                      }))
                    }
                  >
                    ‹
                  </Button>
                  {Array.from(
                    { length: data.total_pages },
                    (_, index) => index + 1
                  )
                    .filter(
                      (page) =>
                        page >= Number(data.current_page) - 2 &&
                        page <= Number(data.current_page) + 2
                    )
                    .map((page) => (
                      <Button
                        key={page}
                        variant={
                          page === Number(data.current_page)
                            ? 'primary'
                            : 'secondary'
                        }
                        onClick={() =>
                          updateFilters((current) => ({
                            ...current,
                            page: String(page),
                          }))
                        }
                      >
                        {page}
                      </Button>
                    ))}
                  <Button
                    variant="secondary"
                    disabled={Number(data.current_page) >= data.total_pages}
                    onClick={() =>
                      updateFilters((current) => ({
                        ...current,
                        page: String(Number(current.page) + 1),
                      }))
                    }
                  >
                    ›
                  </Button>
                </div>
              </div>
            ) : null}
          </section>

          <section className="product-table-card">
            <header>
              <h2>Daftar Finishing</h2>
              <span>{data.finishings.length} finishing</span>
            </header>
            <div className="product-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Kategori</th>
                    <th>Nama Finishing</th>
                    <th>Master Finishing</th>
                    <th>Harga</th>
                    <th>Stok</th>
                    <th>Jumlah Item Order</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.finishings.length ? (
                    data.finishings.map((row, index) => (
                      <tr key={row.finishing_id}>
                        <td>{index + 1}</td>
                        <td>
                          <span className="category-badge">
                            {row.category || 'Tanpa Kategori'}
                          </span>
                        </td>
                        <td>
                          <strong>{row.name}</strong>
                          {row.unit_type && row.unit_type !== '~' ? (
                            <small> ({row.unit_type})</small>
                          ) : null}
                        </td>
                        <td>
                          {row.global_finishing ? (
                            <>
                              <strong>{row.global_finishing.global_name}</strong>
                              <small>
                                Maklun:{' '}
                                {formatRupiah(row.global_finishing.reasonable_price)}
                                <br />
                                Kegagalan:{' '}
                                {formatRupiah(row.global_finishing.failed_price)}
                              </small>
                            </>
                          ) : (
                            <small className="product-warning">
                              {!data.global_finishings_ready
                                ? 'Belum disiapkan'
                                : row.global_finishing_id
                                  ? 'Master tidak tersedia'
                                  : 'Belum terhubung'}
                            </small>
                          )}
                        </td>
                        <td>{formatRupiah(row.price)}</td>
                        <td>
                          {tracksStock(row)
                            ? formatNumber(row.stock)
                            : 'Tanpa batas'}
                        </td>
                        <td>{formatNumber(row.order_item_count)}</td>
                        <td>
                          <div className="product-row-actions">
                            <Button
                              variant="secondary"
                              onClick={() => openFinishing(row)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              onClick={() =>
                                deleteItem('finishing', row.finishing_id)
                              }
                            >
                              Hapus
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" className="product-empty">
                        Tidak ada finishing ditemukan
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="product-table-card">
            <header>
              <h2>Daftar Kategori</h2>
              <span>{data.categories.length} kategori</span>
            </header>
            <div className="product-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Category ID</th>
                    <th>Nama Kategori</th>
                    <th>Jumlah Produk</th>
                    <th>Jumlah Finishing</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categories.length ? (
                    data.categories.map((row, index) => (
                      <tr key={row.category_id}>
                        <td>{index + 1}</td>
                        <td>{row.category_id}</td>
                        <td>{row.name}</td>
                        <td>{formatNumber(row.product_count)}</td>
                        <td>{formatNumber(row.finishing_count)}</td>
                        <td>
                          <div className="product-row-actions">
                            <Button
                              variant="secondary"
                              onClick={() =>
                                updateFilters((current) => ({
                                  ...current,
                                  category_id: String(row.category_id),
                                  page: '1',
                                }))
                              }
                            >
                              Lihat Produk
                            </Button>
                            <Button
                              variant="danger"
                              disabled={
                                Number(row.product_count) > 0 ||
                                Number(row.finishing_count) > 0
                              }
                              onClick={() => deleteCategoryItem(row.category_id)}
                            >
                              Hapus
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="product-empty">
                        Tidak ada kategori pada toko ini
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  )
}
