import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api } from "../api/axios";
import Table from "../components/Table/Table";
import Button from "../components/Button/Button";
import Icon from "../components/Icon/Icon";
import Modal from "../components/Modal/Modal";
import PageHeader from "../components/PageHeader/PageHeader";
import "./Orders.css";

const initialFilters = {
    store_id: "",
    start_date: "",
    end_date: "",
    search: "",
    limit: 25,
    page: 1,
};

function toQuery(filters) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
        if (value !== "" && value !== null && value !== undefined)
            params.set(key, value);
    });
    return params.toString();
}

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function paymentStatus(order) {
    if (order.is_lunas) return { label: "LUNAS", className: "is-paid" };
    if (Number(order.total_paid) > 0)
        return { label: "DP", className: "has-downpayment" };
    return { label: "BELUM", className: "not-paid" };
}

function dateLabel(value) {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

export default function Orders() {
    const [data, setData] = useState({
        stores: [],
        orders: [],
        current_page: 1,
        total_pages: 1,
        total_items: 0,
    });
    const [filters, setFilters] = useState(initialFilters);
    const { register, handleSubmit, reset } = useForm({
        defaultValues: initialFilters,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [activeOrder, setActiveOrder] = useState(null);
    const [reason, setReason] = useState("");
    const [saving, setSaving] = useState(false);

    async function loadOrders(queryFilters = filters) {
        setLoading(true);
        setError("");
        try {
            const query = toQuery(queryFilters);
            const result = await api.get(`/orders${query ? `?${query}` : ""}`);
            setData(result);
            const nextFilters = {
                store_id: result.current_store_id || "",
                start_date: result.start_date || "",
                end_date: result.end_date || "",
                search: result.search || "",
                limit: result.limit || 25,
                page: result.current_page || 1,
            };
            setFilters(nextFilters);
            reset(nextFilters);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadOrders(initialFilters);
        // Load the initial list once when opening the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function submitFilters(values) {
        setNotice("");
        loadOrders({ ...values, limit: Number(values.limit), page: 1 });
    }

    async function confirmAction() {
        if (!activeOrder || (activeOrder.action === "delete" && !reason.trim()))
            return;
        setSaving(true);
        setError("");
        try {
            const path = `/stores/${data.current_store_id}/orders/${activeOrder.order.order_id}/${activeOrder.action === "delete" ? "delete" : "clear"}`;
            await api.post(
                path,
                activeOrder.action === "delete"
                    ? { keterangan_hapus: reason.trim() }
                    : {},
            );
            setNotice(
                activeOrder.action === "delete"
                    ? "Order berhasil dihapus."
                    : "Semua item order berhasil dikosongkan.",
            );
            setActiveOrder(null);
            setReason("");
            await loadOrders(filters);
        } catch (cause) {
            setError(cause.message);
        } finally {
            setSaving(false);
        }
    }

    const storeId = data.current_store_id || filters.store_id;

    return (
        <div className="orders-page">
            <PageHeader
                title="Data Pesanan"
                description="Cari, tinjau, dan kelola pesanan dari toko yang dipilih."
            />
            {notice ? (
                <p className="page-success" role="status">
                    {notice}
                </p>
            ) : null}
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}

            <form
                className="orders-filter-card"
                onSubmit={handleSubmit(submitFilters)}
            >
                <div className="orders-filter-field">
                    <label htmlFor="orders-store">Pilih Toko</label>
                    <select id="orders-store" {...register("store_id")}>
                        {!data.stores.length ? (
                            <option value="">Tidak ada toko tersedia</option>
                        ) : null}
                        {data.stores.map((store) => (
                            <option key={store.store_id} value={store.store_id}>
                                {store.name}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="orders-filter-field">
                    <label htmlFor="orders-start">Dari Tanggal</label>
                    <input
                        id="orders-start"
                        type="date"
                        {...register("start_date")}
                    />
                </div>
                <div className="orders-filter-field">
                    <label htmlFor="orders-end">Sampai Tanggal</label>
                    <input
                        id="orders-end"
                        type="date"
                        {...register("end_date")}
                    />
                </div>
                <div className="orders-filter-field">
                    <label htmlFor="orders-search">
                        Cari Nomorator / Customer
                    </label>
                    <input
                        id="orders-search"
                        type="search"
                        {...register("search")}
                        placeholder="Ketik pencarian..."
                    />
                </div>
                <div className="orders-filter-field">
                    <label htmlFor="orders-limit">Tampilkan</label>
                    <select id="orders-limit" {...register("limit")}>
                        {[25, 50, 100].map((limit) => (
                            <option key={limit} value={limit}>
                                {limit}
                            </option>
                        ))}
                    </select>
                </div>
                <Button type="submit" disabled={!data.current_store_id}>
                    <Icon name="search" size={14} />
                    Cari
                </Button>
            </form>

            <section className="orders-table-card">
                <div className="orders-table-scroll">
                    <Table className="orders-table">
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Nomorator</th>
                                <th>Customer</th>
                                <th>Item</th>
                                <th>Total Biaya</th>
                                <th>Terbayar</th>
                                <th>Pembayaran</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td className="orders-empty" colSpan="8">
                                        Memuat pesanan...
                                    </td>
                                </tr>
                            ) : null}
                            {!loading && !data.orders.length ? (
                                <tr>
                                    <td className="orders-empty" colSpan="8">
                                        Tidak ada pesanan ditemukan
                                    </td>
                                </tr>
                            ) : null}
                            {!loading
                                ? data.orders.map((order, index) => {
                                      const status = paymentStatus(order);
                                      const pageNumber = Number(
                                          data.current_page || 1,
                                      );
                                      const pageLimit = Number(
                                          data.limit || 25,
                                      );
                                      return (
                                          <tr key={order.order_id}>
                                              <td>
                                                  {(pageNumber - 1) *
                                                      pageLimit +
                                                      index +
                                                      1}
                                              </td>
                                              <td>
                                                  <strong>
                                                      {order.nomorator || "-"}
                                                  </strong>
                                                  <span className="orders-muted">
                                                      {dateLabel(order.date)}
                                                  </span>
                                              </td>
                                              <td>
                                                  <strong>
                                                      {order.customer_name ||
                                                          "-"}
                                                  </strong>
                                                  <span className="orders-muted">
                                                      OP:{" "}
                                                      {order.op_initial || "-"}
                                                  </span>
                                              </td>
                                              <td>
                                                  <span className="orders-item-badge">
                                                      {Number(
                                                          order.item_count,
                                                      ) || 0}{" "}
                                                      Item
                                                  </span>
                                              </td>
                                              <td>{rupiah(order.total)}</td>
                                              <td>
                                                  {rupiah(order.total_paid)}
                                              </td>
                                              <td>
                                                  <span
                                                      className={`orders-payment-badge ${status.className}`}
                                                  >
                                                      {status.label}
                                                  </span>
                                              </td>
                                              <td>
                                                  <div className="orders-actions">
                                                      <Link
                                                          className="orders-icon-button open-order"
                                                          to={`/order?store_id=${encodeURIComponent(storeId)}&id=${encodeURIComponent(order.order_id)}`}
                                                          title="Buka Order"
                                                          aria-label={`Buka order ${order.nomorator}`}
                                                      >
                                                          <Icon name="folder-open" />
                                                      </Link>
                                                      <button
                                                          type="button"
                                                          className="orders-icon-button clear-order"
                                                          title="Kosongkan Item Order"
                                                          aria-label={`Kosongkan item order ${order.nomorator}`}
                                                          onClick={() =>
                                                              setActiveOrder({
                                                                  order,
                                                                  action: "clear",
                                                              })
                                                          }
                                                      >
                                                          <Icon name="eraser" />
                                                      </button>
                                                      <button
                                                          type="button"
                                                          className="orders-icon-button delete-order"
                                                          title="Hapus Order"
                                                          aria-label={`Hapus order ${order.nomorator}`}
                                                          onClick={() => {
                                                              setReason("");
                                                              setActiveOrder({
                                                                  order,
                                                                  action: "delete",
                                                              });
                                                          }}
                                                      >
                                                          <Icon name="trash" />
                                                      </button>
                                                  </div>
                                              </td>
                                          </tr>
                                      );
                                  })
                                : null}
                        </tbody>
                    </Table>
                </div>

                {data.total_pages > 1 ? (
                    <div className="orders-pagination">
                        <span>
                            Menampilkan total{" "}
                            {new Intl.NumberFormat("id-ID").format(
                                data.total_items,
                            )}{" "}
                            pesanan
                        </span>
                        <div className="orders-pagination-controls">
                            <Button
                                variant="secondary"
                                disabled={loading || data.current_page <= 1}
                                onClick={() =>
                                    loadOrders({
                                        ...filters,
                                        page: Number(data.current_page) - 1,
                                    })
                                }
                            >
                                <Icon name="arrow-left" size={14} />
                                Sebelumnya
                            </Button>
                            <span>
                                Halaman {data.current_page} dari{" "}
                                {data.total_pages}
                            </span>
                            <Button
                                variant="secondary"
                                disabled={
                                    loading ||
                                    data.current_page >= data.total_pages
                                }
                                onClick={() =>
                                    loadOrders({
                                        ...filters,
                                        page: Number(data.current_page) + 1,
                                    })
                                }
                            >
                                Berikutnya
                                <Icon name="arrow-right" size={14} />
                            </Button>
                        </div>
                    </div>
                ) : null}
            </section>

            {activeOrder ? (
                <Modal
                    title={
                        activeOrder.action === "delete"
                            ? "Hapus Order"
                            : "Kosongkan Item Order?"
                    }
                    onClose={() => {
                        if (!saving) setActiveOrder(null);
                    }}
                    closeDisabled={saving}
                    size="small"
                >
                    <div className="orders-confirm-content">
                        {activeOrder.action === "delete" ? (
                            <>
                                <p>
                                    Order{" "}
                                    <strong>
                                        {activeOrder.order.nomorator}
                                    </strong>{" "}
                                    akan dihapus. Masukkan alasan penghapusan.
                                </p>
                                <label htmlFor="orders-delete-reason">
                                    Alasan / keterangan
                                </label>
                                <input
                                    id="orders-delete-reason"
                                    value={reason}
                                    onChange={(event) =>
                                        setReason(event.target.value)
                                    }
                                    placeholder="Keterangan..."
                                    autoFocus
                                />
                            </>
                        ) : (
                            <p>
                                Semua item dan diskon pada order{" "}
                                <strong>{activeOrder.order.nomorator}</strong>{" "}
                                akan dihapus permanen. Total order akan di-reset
                                menjadi 0.
                            </p>
                        )}
                        {error ? (
                            <p className="page-error" role="alert">
                                {error}
                            </p>
                        ) : null}
                        <div className="orders-confirm-actions">
                            <Button
                                variant="secondary"
                                disabled={saving}
                                onClick={() => setActiveOrder(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                loading={saving}
                                disabled={
                                    activeOrder.action === "delete" &&
                                    !reason.trim()
                                }
                                onClick={confirmAction}
                            >
                                {activeOrder.action === "delete"
                                    ? "Hapus Sekarang"
                                    : "Ya, Kosongkan"}
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
}
