/**
 * FUNCIÓN PRINCIPAL: Coordina el registro, búsqueda, filtros, pagos, inventario, preparación y gestión de pedidos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import CustomerHistory from "./CustomerHistory";
import {orderAreas, useOrderArea, type OrderArea} from "./OrdersShell";
import AdminIcon from "../administrador/AdminIcon";
import PushSettings from "../administrador/PushSettings";
import { orderImageUrl } from "../../lib/order-image-url";
import ShalomAgencyInput from "../components/ShalomAgencyInput";
import { useCatalog } from "../../lib/use-catalog";
import { manualCatalogModels } from "../../lib/manual-catalog-models";
import { availableForRegistration } from "../../lib/order-registration";
import OrderManagementTabs from "./OrderManagementTabs";
import { paymentFilters, shippingFilters, matchesOrderSelection, matchesShoeCode } from "../../lib/admin-order-view";
import CancelOrder from "./CancelOrder";
import DailyCash from "./DailyCash";
import MonthlyOrderSummary from "./MonthlyOrderSummary";
import Replenishment from "./Replenishment";
import DispatchChecklist from "./DispatchChecklist";
import { downloadBoxLabels } from "../../lib/box-labels";
import { dispatchReady, nextOrderAction, orderDelay, type OrderPreparation } from "../../lib/order-operations";

import { proofTransferSources } from "../../lib/proof-image";

import {useProofImages} from "../../lib/use-proof-images";
import OrderAmountsEditor, {type OrderAmounts} from "./OrderAmountsEditor";
import PaymentReceipts from "./PaymentReceipts";
import ProofPreviews from "./ProofPreviews";
import AmountVisibilityToggle from "../components/AmountVisibilityToggle";
import { useAmountVisibility } from "../../lib/use-amount-visibility";

import { type DragEvent, type FormEvent, useRef, useDeferredValue, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { matchesOrderNumber, orderNumberFromMessage, normalizeOrderSearch, paginateOrders, orderAttention, matchesOrderFilter, orderSaleDate, matchesOperationalPeriod, warehouseSummary, orderMissingData } from "../../lib/admin-order-view";
import PanelIcon from "./PanelIcon";
import { useOrdersRefresh } from "./useOrdersRefresh";
import { flushSync } from "react-dom";
import type { OrderProduct } from "./page";
import { manualOrderCatalog, normalizeCatalogSearch } from "../../lib/manual-order-catalog";
import { orderPdfProduct } from "../../lib/order-pdf-product";
import { downloadWarehousePdf, downloadOrderPdf, shareOrderPdf, orderPdfWhatsAppUrl, prepareOrderPdfImages, orderPdfImagesReady, orderPdfMissingImages } from "../../lib/order-pdf";
import { copyOrderImage } from "../../lib/order-image";
import { loadPdfProductImages, orderPdfPricedItems } from "../../lib/order-pdf";
import { isValidShoeSize } from "../../lib/shoe-size";

export type PaymentStatus = "Debe" | "Pago concluido";
export type ShippingStatus = "Empacado" | "Enviado" | "En destino" | "Entregado" | "Retornado";
export type BalanceStatus = "Pendiente" | "En revisión" | "Confirmado";
export type StatusEvent = { status: string; at: string };
export type PaymentEvent = { kind?: string; id: string; amount: number; at: string; proofKey?: string; proofUrl?: string; proofs?: Array<{proofKey:string;proofUrl:string;proofType:string}> };

export type AdminOrder = {
  id: string; legacyId?: string; createdAt: string; fullName: string; dni: string; phone: string;
  shalomAgency: string; items: string; products: OrderProduct[]; total: number;
  paymentStatus: PaymentStatus; shippingStatus: ShippingStatus;
  balance: number; pickupCode: string;
  balanceProofReceived: boolean;
  initialProofReceived?: boolean;
  preparation?: OrderPreparation;
  balanceStatus: BalanceStatus;
  trackingNumber: string; statusHistory: StatusEvent[];
  adminNotes: string; seller: string; payments: PaymentEvent[];
};
type InventoryRow = { product_id: number; color: string; size: number; stock: number; updated_at: string };
type ManualItem = { productId: number; color: string; size: number; quantity: number; price?: number | string };
type EditDraft = { id: string; fullName: string; dni: string; phone: string; shalomAgency: string; items: ManualItem[]; adminNotes: string; seller: string };

const paymentStatuses: PaymentStatus[] = ["Debe", "Pago concluido"];
const shippingStatuses: ShippingStatus[] = ["Empacado", "Enviado", "En destino", "Entregado", "Retornado"];
const balanceStatuses: BalanceStatus[] = ["Pendiente", "En revisión", "Confirmado"];
const orderDate = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" });
const preparedProofs = new Set<string>();

function orderProductLabel(product?: OrderProduct) {
  if (!product) return "Calzado RAHY";
  const catalogProduct = manualOrderCatalog.find((entry) => entry.id === product.productId)
    || manualOrderCatalog.find((entry) => entry.model.toLowerCase() === product.model.toLowerCase());
  const code = product.code || catalogProduct?.code;
  return `${code ? `${code} · ` : ""}${product.model || catalogProduct?.model || "Calzado RAHY"}`;
}

function DelayBadge({order,now,warehouseDays,transitDays}:{order:AdminOrder;now:number;warehouseDays:number;transitDays:number}) {
  const delay=orderDelay(order,now,warehouseDays,transitDays);
  return delay?<div className={`orderDelay ${delay.overdue?"isOverdue":""}`}><b>{delay.stage}</b> · {delay.days===null?"Sin fecha de envío registrada":`${delay.days} ${delay.days===1?"día":"días"}`}{delay.overdue?" · Revisar demora":""}</div>:null;
}

function orderTrackingUrl(dni: string) {
  const url = new URL("/seguimiento-pedido", window.location.origin);
  url.searchParams.set("dni", dni.replace(/\D/g, "").slice(0, 8));
  return url.toString();
}

async function responseData<T extends { error?: string }>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) return { error: `El servidor no respondió (${response.status}). Inténtalo nuevamente.` } as T;
  try { return JSON.parse(text) as T; }
  catch { return { error: `El servidor devolvió una respuesta inválida (${response.status}).` } as T; }
}
async function reliableFetch(input: RequestInfo | URL, init?: RequestInit) {
  try { return await fetch(input, init); }
  catch {
    await new Promise((resolve) => window.setTimeout(resolve, 450));
    try { return await fetch(input, init); }
    catch { throw new Error("No se pudo conectar con el servidor. Verifica tu internet y vuelve a intentarlo."); }
  }
}

function prepareProof(id: string) {
  if (preparedProofs.has(id)) return;
  preparedProofs.add(id);
  const image = new Image();
  image.src = `/api/admin/orders/proof?id=${encodeURIComponent(id)}`;
}

let cachedDelayRaw: string | null = null;
let cachedDelayDays: {warehouse:number;transit:number} | null = null;
function readDelayDays() {
  try {
    const raw=localStorage.getItem("rahy-delay-days");
    if(raw===cachedDelayRaw)return cachedDelayDays;
    cachedDelayRaw=raw;cachedDelayDays=null;
    const saved=JSON.parse(raw||"null");
    if(saved&&Number.isInteger(saved.warehouse)&&saved.warehouse>=1&&saved.warehouse<=90&&Number.isInteger(saved.transit)&&saved.transit>=1&&saved.transit<=90)cachedDelayDays=saved;
  } catch {cachedDelayDays=null;}
  return cachedDelayDays;
}
function subscribeDelayDays(onChange:()=>void) {
  window.addEventListener("storage",onChange);
  return ()=>window.removeEventListener("storage",onChange);
}

export default function AdminOrders({ orders, canManage=true, initialOrderId="" }: { orders: AdminOrder[]; canManage?:boolean; initialOrderId?:string }) {
  const area = useOrderArea();
  const areaHeading = orderAreas[area];
  const isListArea = ["pedidos", "pagos", "preparacion", "envios"].includes(area);
  useEffect(() => {window.scrollTo({top: 0, behavior: "instant"});}, [area]);
  const {hidden:amountsHidden,toggle:toggleAmounts}=useAmountVisibility();
  const {catalog: manualOrderCatalog, error: catalogError} = useCatalog();
  const catalogModels = useMemo(() => manualCatalogModels(manualOrderCatalog), [manualOrderCatalog]);
  // ESTADO DEL PANEL: pedidos cargados, filtros, formularios abiertos y operaciones en curso.
  const [cancelId,setCancelId]=useState<string|null>(null);
  const [orderList, setOrderList] = useState(orders);
  const [search, setSearch] = useState(initialOrderId);
  const [shoeCodeFilter, setShoeCodeFilter] = useState("");
  const [now,setNow]=useState(()=>Date.now());
  const savedDelayDays = useSyncExternalStore(subscribeDelayDays,readDelayDays,()=>null);
  const [delayOverride,setDelayOverride]=useState<{warehouse:number;transit:number}|null>(null);
  const delayDays = delayOverride ?? savedDelayDays;
  const warehouseDays=delayDays?.warehouse ?? 2, transitDays=delayDays?.transit ?? 5;
  useEffect(()=>{
    const updateNow = () => setNow(Date.now());
    const timer = window.setInterval(updateNow, 60000);
    window.addEventListener("focus", updateNow);
    document.addEventListener("visibilitychange", updateNow);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", updateNow);
      document.removeEventListener("visibilitychange", updateNow);
    };
  },[]);
  function changeDelay(stage:"warehouse"|"transit",value:number){
    const days=Math.max(1,Math.min(90,Math.round(value)||1));
    const settings={warehouse:stage==="warehouse"?days:warehouseDays,transit:stage==="transit"?days:transitDays};
    setDelayOverride(settings);setPageNumber(1);
    try{localStorage.setItem("rahy-delay-days",JSON.stringify(settings));}catch{}
  }
  const [saleDate, setSaleDate] = useState("");
  const [cashRevision,setCashRevision] = useState(0);
  const [initialPayment,setInitialPayment] = useState("50");
  const dateOrders = useMemo(() => orderList.filter((order) => matchesOperationalPeriod(order.createdAt, saleDate)), [orderList, saleDate]);
  const deferredSearch = useDeferredValue(search);
  const [searchByNumber, setSearchByNumber] = useState(Boolean(initialOrderId));
  const [pageNumber, setPageNumber] = useState(1);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(initialOrderId||null);
  const [previousArea, setPreviousArea] = useState(area);
  if (previousArea !== area) {
    setPreviousArea(area); setPageNumber(1); setExpandedOrder(null);
  }
  const [photoViewer, setPhotoViewer] = useState<{ order: AdminOrder; type: "initial" | "balance" } | null>(null);
  const [detailOrder, setDetailOrder] = useState<AdminOrder | null>(()=>orders.find(order=>order.id===initialOrderId)||null);
  const [working, setWorking] = useState("");
  const [error, setError] = useState(initialOrderId&&!orders.some(order=>order.id===initialOrderId)?`El pedido ${initialOrderId} no está en la lista activa. Revisa Historial y anulaciones.`:"");
  const [showCreate, setShowCreate] = useState(false);
  const createBusy = useRef(false);
  const createRequestKey = useRef("");
  const [registrationError,setRegistrationError] = useState("");
  const [stockView,setStockView] = useState<{id:string;rows:InventoryRow[];loading:boolean;error:string}>({id:"",rows:[],loading:false,error:""});
  const [manageTab,setManageTab] = useState(0);
  const [codeSearch, setCodeSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [stockSelection,setStockSelection]=useState({showCreate,productId});
  if(stockSelection.showCreate!==showCreate||stockSelection.productId!==productId){
    setStockSelection({showCreate,productId});
    setStockView({id:"",rows:[],loading:false,error:""});
  }
  const [color, setColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [manualPrice, setManualPrice] = useState("");
  const [manualSize, setManualSize] = useState("");
  const [manualItems, setManualItems] = useState<ManualItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerDni, setCustomerDni] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAgency, setCustomerAgency] = useState("");
  const initialProofs = useProofImages();
  const {files:proof,loading:proofLoading,error:proofError,setError:setProofError}=initialProofs;
  const productSearchRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  type AreaFilters = {task: string; payment: string; shipping: string};
  const defaultsFor = (target: OrderArea): AreaFilters => ({task: "Todos", payment: "Todos", shipping: target === "preparacion" ? "Empacado" : "Todos"});
  const [filtersByArea, setFiltersByArea] = useState<Partial<Record<OrderArea, AreaFilters>>>({});
  const areaFilters = filtersByArea[area] || defaultsFor(area);
  const statusFilter = areaFilters.task, paymentFilter = areaFilters.payment, shippingFilter = areaFilters.shipping;
  function updateAreaFilter(field: keyof AreaFilters, value: string) {
    setFiltersByArea(current => ({...current, [area]: {...defaultsFor(area), ...current[area], [field]: value}}));
  }
  const setStatusFilter = (value: string) => updateAreaFilter("task", value);
  const setPaymentFilter = (value: string) => updateAreaFilter("payment", value);
  const setShippingFilter = (value: string) => updateAreaFilter("shipping", value);
  const [moreFilters, setMoreFilters] = useState(false);
  const selectedFilterLabel = [shoeCodeFilter.trim() ? `Calzado: ${shoeCodeFilter.trim()}` : "", paymentFilter !== "Todos" ? `Pago: ${paymentFilter}` : "", shippingFilter !== "Todos" ? `Envío: ${shippingFilter}` : "", statusFilter !== "Todos" ? statusFilter : ""].filter(Boolean).join(" · ") || "Todos";
  function resetStatusFilters() {
    setShoeCodeFilter(""); setFiltersByArea(current => ({...current, [area]: defaultsFor(area)})); setPageNumber(1); setExpandedOrder(null);
  }
  function changeStatusFilter(group: "payment" | "shipping", value: string) {
    if (group === "payment") setPaymentFilter(value); else setShippingFilter(value);
    setPageNumber(1); setExpandedOrder(null);
  }
  const [success, setSuccess] = useState("");
  const [pdfShareNotice, setPdfShareNotice] = useState<{ order: AdminOrder; message: string; manual: boolean } | null>(null);
  const [editing, setEditing] = useState<EditDraft | null>(null);
  const [recolorTarget, setRecolorTarget] = useState<{ order: AdminOrder; product: OrderProduct; index: number } | null>(null);
  const [recolorError, setRecolorError] = useState("");
  const [showInventory, setShowInventory] = useState(false);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [inventoryProductId, setInventoryProductId] = useState("");
  const [inventoryColor, setInventoryColor] = useState("");
  const [inventorySize, setInventorySize] = useState("");
  const [inventoryStock, setInventoryStock] = useState("");
  const knownCustomers = useMemo(() => {
    const customers = new Map<string, Pick<AdminOrder, "fullName" | "dni" | "phone" | "shalomAgency">>();
    for (const order of orderList) {
      if (order.dni && !customers.has(order.dni)) customers.set(order.dni, order);
    }
    return [...customers.values()].sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));
  }, [orderList]);

  function selectKnownCustomer(dni: string) {
    const customer = knownCustomers.find((item) => item.dni === dni);
    if (!customer) return;
    setCustomerName(customer.fullName);
    setCustomerDni(customer.dni);
    setCustomerPhone(customer.phone);
    setCustomerAgency(customer.shalomAgency);
  }
  const [inventorySearch, setInventorySearch] = useState("");
  const [paymentOrder, setPaymentOrder] = useState<AdminOrder | null>(null);
  const paymentProofs = useProofImages();
  const {files:paymentProof,loading:paymentProofLoading,error:paymentProofError,setError:setPaymentProofError}=paymentProofs;
  const [paymentDragging, setPaymentDragging] = useState(false);
  const sellerReport = area === "vendedores";
  const [sellerMonth, setSellerMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const refreshPaused = Boolean(cancelId || working || editing || paymentOrder || showCreate || expandedOrder || detailOrder || photoViewer || recolorTarget || (showInventory && area === "inventario"));
  const { refresh, refreshing, refreshError, lastUpdated } = useOrdersRefresh(setOrderList, refreshPaused);
  const attentionCounts = useMemo(() => dateOrders.reduce((counts, order) => {
    const attention = orderAttention(order);
    for (const key of ["any", "review", "shipping", "balance"] as const) if (attention[key]) counts[key]++;
    return counts;
  }, { any: 0, review: 0, shipping: 0, balance: 0 }), [dateOrders]);
  function selectAttention(filter: string, target: OrderArea = area) {
    setFiltersByArea(current => ({...current, [target]: {...defaultsFor(target), task: filter}}));
    setShoeCodeFilter(""); setPageNumber(1); setExpandedOrder(null); setMoreFilters(true); setSearch("");
    if (target !== area) window.location.hash = target;
  }
  const matches = useMemo(() => {
    const term = normalizeCatalogSearch(codeSearch);
    return term ? catalogModels.filter((product) => normalizeCatalogSearch(`${product.code} ${product.model} ${product.gender}`).includes(term)) : [];
  }, [codeSearch, catalogModels]);
  const selectedProduct = manualOrderCatalog.find((product) => String(product.id) === productId);
  const selectedModel = catalogModels.find(model => model.productIds.includes(Number(productId)));
  // STOCK DEL REGISTRO: consulta el modelo elegido; las cantidades del borrador reducen la disponibilidad mostrada.
  useEffect(()=>{
    if (!showCreate || !productId) return;
    const controller=new AbortController();
    void fetch(`/api/admin/inventory?productId=${productId}`,{cache:"no-store",signal:controller.signal}).then(async response=>{
      const result=await responseData<{inventory?:InventoryRow[];error?:string}>(response);
      if(!response.ok)throw new Error(result.error || "No se pudo consultar el stock.");
      if(!controller.signal.aborted)setStockView({id:productId,rows:result.inventory || [],loading:false,error:""});
    }).catch(cause=>{if(!controller.signal.aborted)setStockView({id:productId,rows:[],loading:false,error:cause instanceof Error?cause.message:"No se pudo consultar el stock."});});
    return()=>{controller.abort();};
  },[showCreate,productId]);
  const stockLoaded=stockView.id===productId&&!stockView.loading&&!stockView.error;
  const variantStock=stockLoaded?stockView.rows.filter(row=>row.color===color):[];
  const chosenStock=variantStock.find(row=>Number(row.size)===Number(manualSize));
  const availableStock=chosenStock?availableForRegistration(chosenStock.stock,{productId:Number(productId),color,size:Number(manualSize)},manualItems):null;
  const suggestedSizes=[...new Set([36,37,38,39,40,41,42,43,44,...variantStock.map(row=>Number(row.size))])].sort((a,b)=>a-b);
  function goToRegistrationStep(step:string) {
    const section=document.getElementById(`registration-${step}`);
    section?.scrollIntoView({block:"start",behavior:"smooth"});
  }
  function openManagement(order:AdminOrder,tab=area === "pagos" ? 1 : area === "envios" || area === "preparacion" ? 2 : 0) {
    setManageTab(tab);setExpandedOrder(order.id);
    window.setTimeout(()=>document.getElementById(`manage-${order.id}`)?.scrollIntoView({block:"start",behavior:"smooth"}),0);
  }
  function runNextAction(order:AdminOrder) {
    const action=nextOrderAction(order);
    if(action.kind==="separate"){void markPreparation(order);return;}
    if(action.kind==="payment"){void registerPartialPayment(order);return;}
    if(action.kind==="deliver"){
      if(window.confirm(`¿Confirmas que el cliente ya recibió el pedido ${order.id}?`))void updateStatus(order.id,{shippingStatus:"Entregado"});
      return;
    }
    if(action.kind==="detail"){setDetailOrder(order);return;}
    openManagement(order,action.tab);
  }
  const manualTotal = manualItems.reduce((sum, item) => sum + Math.round(Number(item.price ?? manualOrderCatalog.find((product) => product.id === item.productId)?.price ?? 0) * 100) * item.quantity, 0) / 100;
  const inventoryProduct = manualOrderCatalog.find((product) => String(product.id) === inventoryProductId);
  const visibleInventory = useMemo(() => {
    const term = normalizeCatalogSearch(inventorySearch);
    if (!term) return inventory;
    return inventory.filter((row) => {
      const product = manualOrderCatalog.find((item) => item.id === row.product_id);
      return normalizeCatalogSearch(`${product?.code || ""} ${product?.model || ""} ${row.color} ${row.size} ${row.stock}`).includes(term);
    });
  }, [inventory, inventorySearch, manualOrderCatalog]);
  // LISTADO Y ALMACÉN: combina búsqueda, fecha, pago y envío; agrupa todos los resultados antes de paginar.
  const searchIndex = useMemo(() => orderList.map((order) => ({
    order,
    text: normalizeOrderSearch([order.id, order.legacyId || "", order.fullName, order.dni, order.phone, order.shalomAgency, order.seller, order.items, order.trackingNumber].join(" ")),
  })), [orderList]);
  const contextOrders = useMemo(() => {
    const term = normalizeOrderSearch(deferredSearch);
    return searchIndex.filter(({order, text}) => matchesOperationalPeriod(order.createdAt, saleDate, deferredSearch) && (!term || (searchByNumber ? matchesOrderNumber(order, term) : text.includes(term)))).map(({order}) => order);
  }, [searchIndex, deferredSearch, searchByNumber, saleDate]);
  const taskOrders = useMemo(() => contextOrders.filter(order => statusFilter === "Demorados" ? orderDelay(order,now,warehouseDays,transitDays)?.overdue : statusFilter === "Datos pendientes" ? orderMissingData(order).length > 0 : matchesOrderFilter(order, statusFilter)), [contextOrders, statusFilter, now, warehouseDays, transitDays]);
  const visible = useMemo(() => {
    const taskIds = new Set(taskOrders.map(order => order.id));
    return contextOrders.filter(order => matchesShoeCode(order, shoeCodeFilter) && matchesOrderSelection(order, {payment: paymentFilter, shipping: shippingFilter, taskMatches: taskIds.has(order.id)}, expandedOrder));
  }, [contextOrders, taskOrders, paymentFilter, shippingFilter, expandedOrder, shoeCodeFilter]);
  const availableShoeCodes = useMemo(() => {
    const codes = new Map<string, Set<string>>();
    for (const order of taskOrders) {
      if (!matchesOrderSelection(order, {payment: paymentFilter, shipping: shippingFilter})) continue;
      for (const product of order.products) {
        const code = product.code?.trim();
        if (!code) continue;
        const models = codes.get(code) || new Set<string>();
        models.add(product.model);
        codes.set(code, models);
      }
    }
    return [...codes].sort(([a], [b]) => a.localeCompare(b, "es", {numeric: true}));
  }, [taskOrders, paymentFilter, shippingFilter]);
  const warehouseRows = useMemo(() => warehouseSummary(visible), [visible]);
  const warehousePairs = warehouseRows.reduce((sum, row) => sum + row.quantity, 0);
  const saleDateLabel = saleDate ? saleDate.split("-").reverse().join("/") : "Todas las fechas";
  function selectSaleDate(value: string) {
    setSaleDate(value); setPageNumber(1); setExpandedOrder(null);
  }
  const todayDate = orderSaleDate(new Date(now));
  const yesterdayDate = orderSaleDate(new Date(now - 24 * 60 * 60 * 1000));
  const hasActiveFilters = Boolean(search || saleDate || searchByNumber || shoeCodeFilter || paymentFilter !== "Todos" || shippingFilter !== defaultsFor(area).shipping || statusFilter !== "Todos");
  function clearOrderFilters() {
    setSaleDate(""); setSearch(""); setSearchByNumber(false); resetStatusFilters(); setMoreFilters(false);
  }
  const pagination = paginateOrders(visible, pageNumber);
  const [, setPdfImageRevision] = useState(0);
  const pdfImageSources = JSON.stringify([...new Set([...pagination.items, ...(detailOrder ? [detailOrder] : [])].flatMap((order) => order.products.map((product) => orderPdfProduct(product).image).filter(Boolean)))]);
  useEffect(() => {
    let active = true;
    const items = (JSON.parse(pdfImageSources) as string[]).map((image) => ({ image, model: "", color: "", size: "", quantity: 1 }));
    void prepareOrderPdfImages({ items }).then(() => { if (active) setPdfImageRevision((revision) => revision + 1); });
    return () => { active = false; };
  }, [pdfImageSources]);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("unlocked") === "1") {
      url.searchParams.delete("unlocked");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  useEffect(() => {
    if (!photoViewer) return;
    const closeWithEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setPhotoViewer(null); };
    window.addEventListener("keydown", closeWithEscape);
    return () => window.removeEventListener("keydown", closeWithEscape);
  }, [photoViewer]);

  // CAMBIOS DEL PEDIDO: envía estados, separación y revisión al servidor para validarlos y guardarlos.
  async function updateStatus(id: string, change: { paymentStatus: PaymentStatus } | { shippingStatus: ShippingStatus } | { balanceStatus: BalanceStatus }) {
    const previous = orderList.find((order) => order.id === id);
    flushSync(() => {
      setWorking(id);
      setError("");
      setOrderList((current) => current.map((order) => order.id === id ? { ...order, ...change, statusHistory: [...order.statusHistory, { status: "paymentStatus" in change ? `Pago: ${change.paymentStatus}` : "shippingStatus" in change ? `Envío: ${change.shippingStatus}` : `Saldo: ${change.balanceStatus}`, at: new Date().toISOString() }] } : order));
    });
    try {
      const response = await reliableFetch(`/api/admin/orders?id=${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
      const result = await responseData<{ error?: string; order?:AdminOrder }>(response);
      if (!response.ok) throw new Error(result.error || "No se pudo cambiar el estado");
      if(result.order){setOrderList(current=>current.map(order=>order.id===id?result.order!:order));setDetailOrder(current=>current?.id===id?result.order!:current);}
      if ("paymentStatus" in change) setCashRevision(value=>value+1);
    } catch (cause) {
      if (previous) setOrderList((current) => current.map((order) => order.id === id ? previous : order));
      setError(cause instanceof Error ? cause.message : "No se pudo cambiar el estado");
    }
    finally { setWorking(""); }
  }

  async function markPreparation(order: AdminOrder, checked?:number[]) {
    setWorking(`warehouse-${order.id}`); setError("");
    try {
      const response = await fetch("/api/admin/orders/preparation",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:order.id,separated:checked===undefined?!order.preparation?.separated:Boolean(order.preparation?.separated),version:order.preparation?.version||0,...(checked===undefined?{}:{checked})})});
      const result = await responseData<{error?:string;order?:AdminOrder}>(response);
      if (!response.ok || !result.order) throw new Error(result.error || "No se pudo guardar la separación.");
      setOrderList(current=>current.map(item=>item.id===order.id?result.order!:item));
      setDetailOrder(current=>current?.id===order.id?result.order!:current);
      setSuccess(`Pedido ${order.id}: ${checked!==undefined?"revisión de pares guardada":result.order.preparation?.separated ? "separado en almacén" : "por separar"}.`);
    } catch (cause) { setError(cause instanceof Error?cause.message:"No se pudo guardar la separación."); }
    finally { setWorking(""); }
  }

  function printLabels(selected:AdminOrder[]) {
    setError("");
    try{downloadBoxLabels(selected.map(order=>({id:order.id,shalomAgency:order.shalomAgency,items:order.products.map(orderPdfProduct)})),window.location.origin);}
    catch(cause){setError(cause instanceof Error?cause.message:"No se pudieron generar las etiquetas.");}
  }

  async function downloadWarehouse() {
    setWorking("warehouse-pdf"); setError("");
    try {
      await downloadWarehousePdf(visible.map(order=>({id:order.id,separated:order.preparation?.separated,items:order.products.map(orderPdfProduct)})),saleDate,selectedFilterLabel);
    } catch (cause) { setError(cause instanceof Error?cause.message:"No se pudo generar la hoja de almacén."); }
    finally { setWorking(""); }
  }

  // CORRECCIONES: edición del cliente y sus calzados, conservando las variantes originales.
  function openEditor(order: AdminOrder) {
    const items = order.products.map((product) => {
      const catalogProduct = manualOrderCatalog.find((entry) => entry.id === product.productId) || manualOrderCatalog.find((entry) => entry.model.toLowerCase() === product.model.toLowerCase());
      return { productId: catalogProduct?.id || 0, color: product.color || catalogProduct?.colors[0]?.name || "", size: Number(product.size) || 0, quantity: product.quantity || 1, price: product.price ?? catalogProduct?.price ?? 0 };
    }).filter((item) => item.productId);
    setError(""); setSuccess("");
    setEditing({ id: order.id, fullName: order.fullName, dni: order.dni, phone: order.phone, shalomAgency: order.shalomAgency, items, adminNotes: order.adminNotes, seller: order.seller });
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setWorking(editing.id); setError("");
    try {
      const response = await reliableFetch(`/api/admin/orders?id=${encodeURIComponent(editing.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ edit: { fullName: editing.fullName, dni: editing.dni, phone: editing.phone, shalomAgency: editing.shalomAgency, items: editing.items, adminNotes: editing.adminNotes, seller: editing.seller } }) });
      const result = await responseData<{ order?: AdminOrder; error?: string }>(response);
      if (!response.ok || !result.order) throw new Error(result.error || "No se pudo editar el pedido");
      setOrderList((current) => current.map((order) => order.id === editing.id ? result.order! : order));
      setDetailOrder(current => current?.id === editing.id ? result.order! : current);
      setCashRevision(value => value + 1);
      setEditing(null); setSuccess(`Pedido ${editing.id} actualizado correctamente.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo editar el pedido"); }
    finally { setWorking(""); }
  }

  async function recolorItem(order: AdminOrder, product: OrderProduct, toColor: string) {
    if (toColor === product.color) { setRecolorTarget(null); return; }
    setWorking(`recolor-${order.id}`); setRecolorError(""); setError("");
    try {
      const response = await reliableFetch(`/api/admin/orders?id=${encodeURIComponent(order.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recolor: { productId: product.productId, color: product.color, size: Number(product.size) || 0, toColor } }) });
      const result = await responseData<{ order?: AdminOrder; error?: string }>(response);
      if (!response.ok || !result.order) throw new Error(result.error || "No se pudo cambiar el color");
      setOrderList((current) => current.map((currentOrder) => currentOrder.id === order.id ? result.order! : currentOrder));
      setRecolorTarget(null); setSuccess(`Color de ${product.model} cambiado a ${toColor}.`);
    } catch (cause) { setRecolorError(cause instanceof Error ? cause.message : "No se pudo cambiar el color"); }
    finally { setWorking(""); }
  }

  // INVENTARIO: consulta y mantenimiento de existencias por modelo, color y talla.
  async function toggleInventory() {
    const next = !showInventory; setShowInventory(next); setError(""); setRecolorError("");
    if (!next) return;
    try { const response = await reliableFetch("/api/admin/inventory"); const result = await responseData<{ inventory?: InventoryRow[]; error?: string }>(response); if (!response.ok) throw new Error(result.error); setInventory(result.inventory || []); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo cargar el inventario"); }
  }

  async function saveInventory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setWorking("inventory"); setError("");
    try { const response = await reliableFetch("/api/admin/inventory", { method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify({productId:Number(inventoryProductId),color:inventoryColor,size:Number(inventorySize),stock:Number(inventoryStock)}) }); const result = await responseData<{item?:InventoryRow;error?:string}>(response); if (!response.ok || !result.item) throw new Error(result.error); setInventory((current)=>[result.item!,...current.filter((item)=>!(item.product_id===result.item!.product_id&&item.color===result.item!.color&&item.size===result.item!.size))]); setSuccess("Inventario actualizado correctamente."); }
    catch(cause){setError(cause instanceof Error?cause.message:"No se pudo guardar el inventario");} finally{setWorking("");}
  }

  function editInventory(row: InventoryRow) {
    setInventoryProductId(String(row.product_id)); setInventoryColor(row.color);
    setInventorySize(String(row.size)); setInventoryStock(String(row.stock));
    setSuccess("Existencia cargada para editar. Cambia las unidades y guarda.");
  }

  async function deleteInventory(row: InventoryRow) {
    const product = manualOrderCatalog.find((item) => item.id === row.product_id);
    if (!window.confirm(`¿Eliminar el stock de ${product?.model || "este modelo"}, ${row.color}, talla ${row.size}?`)) return;
    setWorking("inventory"); setError("");
    try {
      const query = new URLSearchParams({ productId:String(row.product_id), color:row.color, size:String(row.size) });
      const response = await reliableFetch(`/api/admin/inventory?${query}`, { method:"DELETE" });
      const result = await responseData<{error?:string}>(response);
      if (!response.ok) throw new Error(result.error || "No se pudo eliminar la existencia");
      setInventory((current) => current.filter((item) => !(item.product_id===row.product_id && item.color===row.color && item.size===row.size)));
      setSuccess("Existencia eliminada correctamente.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo eliminar la existencia"); }
    finally { setWorking(""); }
  }

  async function saveOrderAmounts(id:string,amounts:OrderAmounts){
    setWorking(id);setError("");setSuccess("");
    try{
      const response=await reliableFetch(`/api/admin/orders?id=${encodeURIComponent(id)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({amounts})});
      const result=await responseData<{error?:string;order?:AdminOrder}>(response);
      if(!response.ok||!result.order)throw new Error(result.error||"No se pudieron guardar los importes.");
      setOrderList(current=>current.map(order=>order.id===id?result.order!:order));
      setDetailOrder(current=>current?.id===id?result.order!:current);
      setCashRevision(value=>value+1);setSuccess(`Total, recibido y saldo del pedido ${id} actualizados.`);
    }finally{setWorking("");}
  }

  async function updateTracking(id: string, change: { balance: number } | { seller: string } | { pickupCode: string } | { trackingNumber: string }) {
    const previous = orderList.find((order) => order.id === id);
    setWorking(id); setError("");
    try {
      const response = await reliableFetch(`/api/admin/orders?id=${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
      const result = await responseData<{ error?: string }>(response);
      if (!response.ok) throw new Error(result.error || "No se pudo guardar");
      setOrderList((current) => current.map((order) => order.id === id ? { ...order, ...change, ...("balance" in change ? { paymentStatus: change.balance <= 0 ? "Pago concluido" : "Debe", statusHistory: [...order.statusHistory, { status: `Saldo actualizado: S/ ${change.balance.toFixed(2)}`, at: new Date().toISOString() }] } : {}) } : order));
    } catch (cause) {
      if (previous) setOrderList((current) => current.map((order) => order.id === id ? previous : order));
      setError(cause instanceof Error ? cause.message : "No se pudo guardar");
    } finally { setWorking(""); }
  }

  // COBROS: abre el formulario de abono y guarda comprobante, saldo e historial.
  async function registerPartialPayment(order: AdminOrder) {
    resetPaymentProof(); setPaymentOrder(order); setError("");
  }
  function resetPaymentProof() {
    paymentProofs.reset(); setPaymentDragging(false);
  }
  function closePayment() {
    if (working === "payment") return;
    resetPaymentProof(); setPaymentOrder(null);
  }
  async function acceptPaymentProof(sources:Array<File|string>) {
    if(working==="payment")return;
    setPaymentDragging(false);await paymentProofs.add(sources);
  }
  async function savePartialPayment(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!paymentOrder||working==="payment"||paymentProofLoading)return;if(!paymentProof.length){setPaymentProofError("Adjunta el comprobante antes de registrar el abono.");return;}const form=new FormData(event.currentTarget);for(const file of paymentProof)form.append("proof",file);const amount=Number(form.get("amount"));form.set("orderId",paymentOrder.id);setWorking("payment");setError("");
    try {
      const response=await reliableFetch("/api/admin/orders/payment",{method:"POST",body:form});
      const result=await responseData<{error?:string;balance?:number;paymentStatus?:PaymentStatus;statusHistory?:StatusEvent[];payments?:PaymentEvent[]}>(response);
      if(!response.ok||typeof result.balance!=="number") throw new Error(result.error||"No se pudo registrar el pago.");
      setCashRevision(value=>value+1);
      setOrderList((current)=>current.map((item)=>item.id===paymentOrder.id?{...item,balance:result.balance!,paymentStatus:result.paymentStatus||item.paymentStatus,balanceStatus:"Confirmado",statusHistory:result.statusHistory||item.statusHistory,payments:result.payments||item.payments}:item));
      setSuccess(`Pago de S/ ${amount.toFixed(2)} registrado en ${paymentOrder.id}.`);resetPaymentProof();setPaymentOrder(null);
    } catch(cause){setError(cause instanceof Error?cause.message:"No se pudo registrar el pago.");}
    finally{setWorking("");}
  }

  function deleteOrder(order:AdminOrder){setCancelId(order.id);}

  // COMUNICACIÓN: prepara mensajes para que el usuario complete el envío en WhatsApp.
  function notifyDestination(order: AdminOrder) {
    const digits = order.phone.replace(/\D/g, "");
    const whatsappPhone = digits.length === 9 ? `51${digits}` : digits;
    const firstName = order.fullName.trim().split(/\s+/)[0] || "cliente";
    const trackingUrl = orderTrackingUrl(order.dni);
    const message = [
      `Hola ${firstName}, te escribimos de RAHY Perú.`,
      `Tu pedido ${order.id} ya se encuentra en destino en la agencia de envío: ${order.shalomAgency}.`,
      order.balance > 0 ? `Tu saldo pendiente es S/ ${order.balance.toFixed(2)}.` : "Tu pedido no tiene saldo pendiente.",
      `Puedes revisar el estado de tu pedido ingresando tu DNI aquí: ${trackingUrl}`,
      "Gracias por tu compra.",
    ].join("\n\n");
    window.open(`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  }

  function remindBalance(order: AdminOrder) {
    const digits = order.phone.replace(/\D/g, "");
    const whatsappPhone = digits.length === 9 ? `51${digits}` : digits;
    const firstName = order.fullName.trim().split(/\s+/)[0] || "cliente";
    const message = `Hola ${firstName}, te escribimos de RAHY Perú.%0A%0ATu pedido ${encodeURIComponent(order.id)} tiene un saldo pendiente de S/ ${order.balance.toFixed(2)}.%0APuedes revisar y completar el pago aquí: ${encodeURIComponent(orderTrackingUrl(order.dni))}%0A%0AGracias por tu compra.`;
    window.open(`https://wa.me/${whatsappPhone}?text=${message}`, "_blank", "noopener,noreferrer");
  }

  function sendOrderDetail(order: AdminOrder) {
    const digits = order.phone.replace(/\D/g, "");
    const whatsappPhone = digits.length === 9 ? `51${digits}` : digits;
    if (!whatsappPhone) return;
    const firstName = order.fullName.trim().split(/\s+/)[0] || "cliente";
    const lines = [
      `Hola ${firstName}, aquí está el detalle de tu pedido ${order.id}:`,
      "",
      ...order.products.map((product) => `${product.model}${product.code ? ` (${product.code})` : ""} · ${product.color || "sin color"} · Talla ${product.size} · ${product.quantity} par(es)${product.price ? ` · S/ ${(product.price * product.quantity).toFixed(2)}` : ""}`),
      "",
      `Total: S/ ${order.total.toFixed(2)}`,
      `Saldo pendiente: S/ ${order.balance.toFixed(2)}`,
      `Recojo en la agencia: ${order.shalomAgency}`,
      `Haz seguimiento de tu pedido con tu DNI:`,
      orderTrackingUrl(order.dni),
      "Gracias por tu compra.",
    ].join("\n");
    window.open(`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(lines)}`, "_blank", "noopener,noreferrer");
  }

  // DOCUMENTOS: resuelve fotos y datos antes de descargar o compartir el PDF.
  function orderToPdf(order: AdminOrder) {
    return { id: order.id, createdAt: order.createdAt, fullName: order.fullName, dni: order.dni, phone: order.phone, shalomAgency: order.shalomAgency, total: order.total, balance: order.balance, items: order.products.map(orderPdfProduct) };
  }

  async function downloadDetailPdf(order: AdminOrder) {
    setWorking(`pdf-${order.id}`); setError("");
    try {
      const data = orderToPdf(order);
      await prepareOrderPdfImages(data);
      if (orderPdfMissingImages(data)) throw new Error("No se pudieron cargar todas las fotos. Recarga la página y comprueba el modelo y color del pedido.");
      await downloadOrderPdf(data);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo descargar el PDF con fotos."); }
    finally { setWorking(""); }
  }

  async function copyDetailImage(order: AdminOrder) {
    if (working.startsWith("pdf-")) return;
    setWorking(`pdf-copy-${order.id}`); setError(""); setPdfShareNotice(null);
    try {
      const data = orderToPdf(order);
      data.items = orderPdfPricedItems(data);
      await copyOrderImage(data, () => loadPdfProductImages(data.items));
      setPdfShareNotice({ order, message: "Pedido copiado como imagen con fotos. Abre el chat de WhatsApp y pega con ⌘V en Mac o Ctrl+V en Windows.", manual: false });
    } catch (cause) {
      setPdfShareNotice({ order, message: cause instanceof Error && cause.name !== "NotAllowedError" ? cause.message : "No se pudo copiar. Permite el acceso al portapapeles en el navegador y vuelve a pulsar Copiar pedido con fotos.", manual: true });
    } finally { setWorking(""); }
  }

  async function sendDetailPdf(order: AdminOrder) {
    if (working.startsWith("pdf-") || !orderPdfImagesReady(orderToPdf(order))) return;
    if (orderPdfMissingImages(orderToPdf(order))) { setError("No se pudieron cargar todas las fotos de este pedido. Recarga la página y comprueba el modelo y color antes de enviar el PDF."); return; }
    if (!order.phone.replace(/\D/g, "")) { setError("El pedido no tiene un teléfono válido."); return; }
    setWorking(`pdf-${order.id}`); setError(""); setSuccess(""); setPdfShareNotice(null);
    try {
      const result = await shareOrderPdf(orderToPdf(order));
      if (result === "cancelled") return;
      const message = result === "shared"
        ? `El PDF de ${order.id} se entregó a la aplicación elegida. Completa el envío al cliente en WhatsApp.`
        : result === "popup-blocked"
          ? `Se descargó el PDF de ${order.id}. Pulsa ABRIR WHATSAPP y adjúntalo como documento en el chat del cliente.`
          : `Se abrió el chat del cliente y se descargó el PDF de ${order.id}. En WhatsApp, selecciona Adjuntar > Documento y elige ese archivo. Este navegador no permite adjuntarlo automáticamente.`;
      setPdfShareNotice({ order, message, manual: result !== "shared" });
    } catch {
      setPdfShareNotice({ order, message: "No se pudo compartir el archivo desde este equipo. Descarga el PDF y abre WhatsApp para adjuntarlo como documento.", manual: true });
    } finally { setWorking(""); }
  }

  // REGISTRO MANUAL: selección de variantes, tallas, cantidades y comprobante.
  function selectProduct(id: number) {
    const product = manualOrderCatalog.find((entry) => entry.id === id);
    if (!product) return;
    setProductId(String(id));
    setColor(product.colors[0]?.name || "");
    setCodeSearch(product.code);
    setManualPrice("");
  }

  function addManualItem() {
    if (!selectedProduct || !color || !isValidShoeSize(Number(manualSize))) {
      setError("Selecciona el modelo, color y una talla válida (puede terminar en .5) antes de agregarlo."); return;
    }
    if (availableStock !== null && quantity > availableStock) {setError(`Solo puedes agregar ${availableStock} pares más de este color y talla.`);return;}
    const price = Number(manualPrice);
    if (!Number.isFinite(price) || price <= 0 || price > 1000000 || Math.abs(price*100-Math.round(price*100)) > 0.000001) {
      setError("Ingresa un precio por par válido, mayor que cero y con hasta dos decimales."); return;
    }
    const variantItems=manualItems.filter(item=>item.productId===selectedProduct.id&&item.color===color&&item.size===Number(manualSize));
    const existing=variantItems.find(item=>Number(item.price)===price);
    if (variantItems.reduce((sum,item)=>sum+item.quantity,0)+quantity>100 || (!existing&&manualItems.length>=30)) {setError("El pedido admite hasta 30 variantes y 100 pares por variante.");return;}
    const next = { productId:selectedProduct.id, color, size:Number(manualSize), quantity, price:Math.round(price*100)/100 };
    setManualItems((current) => {
      const found = current.find((item) => item.productId===next.productId && item.color===next.color && item.size===next.size && Number(item.price)===next.price);
      return found ? current.map((item) => item===found ? {...item, quantity:Math.min(100,item.quantity+next.quantity)} : item) : [...current,next];
    });
    setCodeSearch(""); setProductId(""); setColor(""); setManualSize(""); setQuantity(1); setManualPrice(""); setError("");
  }

  async function acceptProof(sources:Array<File|string>) {
    if(createBusy.current)return;
    setDragging(false);await initialProofs.add(sources);
  }

  // GUARDADO: bloquea el doble toque y reutiliza la clave de solicitud si hay que reintentar.
  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(createBusy.current)return;
    if (proofLoading || !proof.length) { setProofError("Adjunta una foto válida antes de registrar el pedido."); return; }
    if (!manualItems.length) {setRegistrationError("Agrega al menos un calzado al pedido."); return;}
    createBusy.current=true;setWorking("create"); setError("");setRegistrationError("");
    const form = new FormData(event.currentTarget);
    createRequestKey.current ||= crypto.randomUUID(); form.set("requestKey",createRequestKey.current);
    form.set("items", JSON.stringify(manualItems));
    for(const file of proof) form.append("yapeProof", file);
    try {
      let response = await fetch("/api/admin/orders", { method: "POST", body: form });
      let result = await responseData<{ order?: AdminOrder; error?: string; duplicate?: boolean; replayed?:boolean }>(response);
      if (response.status === 409 && result.duplicate) {
        if(!window.confirm(`${result.error}\n\n¿Es una nueva venta y deseas registrarla de todas formas?`)) {setRegistrationError("No se creó otro pedido. Tus datos siguen aquí para revisarlos.");return;}
        form.set("allowDuplicate", "yes");
        response = await fetch("/api/admin/orders", { method: "POST", body: form });
        result = await responseData<{ order?: AdminOrder; error?: string; duplicate?: boolean; replayed?:boolean }>(response);
      }
      if (!response.ok || !result.order) throw new Error(result.error || "No se pudo registrar el pedido");
      setOrderList((current) => [result.order!, ...current.filter(order=>order.id!==result.order!.id)]);
      resetStatusFilters(); setSearch("");
      selectSaleDate(saleDate ? orderSaleDate(result.order.createdAt) : "");
      if(!result.replayed)setInventory((current) => current.map((stock) => { const sold=manualItems.filter((item)=>item.productId===stock.product_id&&item.color===stock.color&&item.size===stock.size).reduce((sum,item)=>sum+item.quantity,0); return sold?{...stock,stock:Math.max(0,stock.stock-sold)}:stock; }));
      setSuccess(`Pedido ${result.order.id} ${result.replayed?"recuperado: ya estaba registrado":"registrado correctamente"}.`);
      setCashRevision(value=>value+1); setInitialPayment("50");
      createRequestKey.current="";
      setCodeSearch(""); setProductId(""); setColor(""); setManualSize(""); setQuantity(1); setManualPrice(""); setManualItems([]); initialProofs.reset();
      setCustomerName(""); setCustomerDni(""); setCustomerPhone(""); setCustomerAgency(""); setShowCreate(false);
    } catch (cause) { setRegistrationError(cause instanceof Error ? cause.message : "No se pudo registrar el pedido. Puedes reintentar sin duplicarlo."); }
    finally { createBusy.current=false;setWorking(""); }
  }

  const pdfNotice = pdfShareNotice && <div className="pdfShareNotice" role="status">
    <p>{pdfShareNotice.message}</p>
    {pdfShareNotice.manual && <div>
      <button type="button" onClick={() => downloadDetailPdf(pdfShareNotice.order)}>DESCARGAR PDF CON FOTOS</button>
      <a href={orderPdfWhatsAppUrl(orderToPdf(pdfShareNotice.order))} target="_blank" rel="noopener noreferrer">ABRIR WHATSAPP</a>
    </div>}
    <button type="button" onClick={() => setPdfShareNotice(null)} aria-label="Cerrar aviso del PDF">Cerrar</button>
  </div>;

  return <>
    {catalogError && <p role="alert">{catalogError}</p>}
    {cancelId&&<CancelOrder id={cancelId} onClose={()=>setCancelId(null)} onDone={()=>{setOrderList(current=>current.filter(order=>order.id!==cancelId));setCancelId(null);setExpandedOrder(null);}}/>}
    <div className="ordersAreaHeading"><div><p>{areaHeading.label}</p><h1>{areaHeading.title}</h1><span>{areaHeading.description}</span></div><div className="ordersAreaActions">{area === "resumen" && <AmountVisibilityToggle hidden={amountsHidden} onToggle={toggleAmounts}/>}<button type="button" className="newOrderButton" disabled={working === "create"} onClick={() => {setError(""); setSuccess(""); setShowCreate(value => !value);}}><AdminIcon name={showCreate ? "close" : "orders"} size={17}/>{showCreate ? "Cerrar registro" : "Registrar pedido"}</button></div></div>
    {error && <p className="adminOrderError" role="alert">{error}</p>}
    {!detailOrder && pdfNotice}
    {success && <div className="adminOrderSuccess" role="status"><b>✓ {success}</b><button type="button" disabled={!orderNumberFromMessage(success)} onClick={() => navigator.clipboard.writeText(orderNumberFromMessage(success))}>COPIAR N.º DE PEDIDO</button><button type="button" aria-label="Cerrar" onClick={() => setSuccess("")}>×</button></div>}
    {showCreate && <form className="manualOrderForm" onSubmit={createOrder} onPaste={(event) => {
      const source = proofTransferSources(event.clipboardData);
      if (source.some(item=>item instanceof File) || (source.length>0 && event.target instanceof Element && event.target.closest(".adminDropPhoto"))) {
        event.preventDefault(); void acceptProof(source);
      }
    }}>
      <div className="manualOrderTitle"><div><small>REGISTRO RÁPIDO · NUEVO PEDIDO</small><h2>Completa los 3 pasos</h2><p>La información se guarda al final. Los campos con * son obligatorios.</p><nav className="manualProgress" aria-label="Pasos del registro"><button type="button" disabled={working==="create"} onClick={()=>goToRegistrationStep("customer")}><b>1</b> Cliente</button><button type="button" disabled={working==="create"} onClick={()=>goToRegistrationStep("products")}><b>2</b> Calzados</button><button type="button" disabled={working==="create"} onClick={()=>goToRegistrationStep("payment")}><b>3</b> Pago</button></nav></div><div className="manualBalance"><span>{manualItems.reduce((sum,item)=>sum+item.quantity,0)} UNIDADES · TOTAL S/ {manualTotal.toFixed(2)}</span><strong>SALDO S/ {Math.max(0, manualTotal - (Number(initialPayment)||0)).toFixed(2)}</strong></div></div>
      <div className="manualOrderGrid" inert={working==="create"}>
        <section id="registration-customer" className="manualStep manualCustomerStep">
          <header><b>1</b><div><h3>Datos del cliente</h3><p>Busca un cliente anterior o completa sus datos.</p></div></header>
          <div className="manualCustomerFields">
            <label className="knownCustomer">CLIENTE ANTERIOR (OPCIONAL)<select value="" onChange={(event) => selectKnownCustomer(event.target.value)}><option value="">Seleccionar cliente guardado…</option>{knownCustomers.map((customer) => <option key={customer.dni} value={customer.dni}>{customer.fullName} · DNI {customer.dni}</option>)}</select><small>Completa automáticamente nombre, DNI, teléfono y agencia.</small></label>
            <label>NOMBRE COMPLETO *<input name="fullName" value={customerName} onChange={(event)=>setCustomerName(event.target.value)} minLength={3} autoComplete="name" placeholder="Nombres y apellidos" autoFocus required /></label>
            <label>DNI *<input name="dni" value={customerDni} onChange={(event)=>setCustomerDni(event.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" pattern="[0-9]{8}" maxLength={8} placeholder="8 números" required /></label>
            <label>TELÉFONO *<input name="phone" value={customerPhone} onChange={(event)=>setCustomerPhone(event.target.value)} inputMode="tel" autoComplete="tel" placeholder="Ej.: 987 654 321" required /></label>
            <label>AGENCIA DE ENVÍO *<ShalomAgencyInput name="shalomAgency" value={customerAgency} onValueChange={setCustomerAgency} required /></label>
          </div>
        </section>
        <CustomerHistory orders={orderList} dni={customerDni} onAgency={setCustomerAgency}/>
        <section id="registration-products" className="manualStep manualProductsStep">
          <header><b>2</b><div><h3>Calzados del pedido</h3><p>Busca por código o nombre, elige el color en la foto y agrégalo.</p></div></header>
          <div className="manualProductControls">
            <div className="catalogPicker"><label>CÓDIGO O MODELO<input ref={productSearchRef} value={codeSearch} onChange={(event) => { setCodeSearch(event.target.value); setProductId(""); setColor(""); }} placeholder="Ej.: 084 o CHELSE BOOST" /></label>{codeSearch && !selectedProduct && <div className="catalogMatches">{matches.length ? matches.map((product) => <button type="button" key={product.id} onClick={() => selectProduct(product.id)}><img src={product.image} alt=""/><span><b>{product.code}</b>{product.model}<small>{product.gender} · {product.category} · S/ {product.price.toFixed(2)}</small></span></button>) : <p>No se encontraron modelos con ese código.</p>}</div>}</div>
            <label className="productModelLabel">MODELO<select value={selectedModel?.id || ""} onChange={(event) => selectProduct(Number(event.target.value))}><option value="">Seleccionar modelo</option>{matches.map((product) => <option value={product.id} key={product.id}>{product.code} · {product.model}</option>)}</select></label>
            <label className="manualSizeInput">TALLA *<input type="number" inputMode="decimal" min="30" max="50" step="0.5" value={manualSize} onChange={(event)=>setManualSize(event.target.value)} placeholder="Ej.: 41.5" onKeyDown={(event)=>{if(event.key==="Enter"){event.preventDefault();addManualItem();}}} /><small>Se aceptan tallas enteras y medias tallas, por ejemplo 41.5.</small></label>
            <label className="manualQuantityInput">CANTIDAD<input type="number" inputMode="numeric" min="1" max="100" value={quantity} onChange={(event)=>setQuantity(Math.max(1, Math.min(100, Number(event.target.value)||1)))} /></label>
            <label className="manualPriceInput">PRECIO POR PAR (S/) *<input type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" value={manualPrice} disabled={!selectedProduct} onChange={event=>setManualPrice(event.target.value)} placeholder="Ej.: 169.00"/><small>Ingresa el precio acordado por un par. Se multiplica por la cantidad.</small></label>
            <fieldset className="visualColorPicker" disabled={!selectedModel}><legend>ELIGE EL COLOR SEGÚN LA FOTO{selectedModel ? ` · ${selectedModel.colors.length} variantes` : ""} *</legend>{selectedModel ? <div>{selectedModel.colors.map((item) => {const selected = Number(productId) === item.productId && color === item.name; return <button type="button" className={selected ? "selected" : ""} aria-pressed={selected} key={`${item.productId}-${item.name}-${item.image}`} onClick={() => {setProductId(String(item.productId)); setColor(item.name);}}><img src={item.image || selectedModel.image} alt={`${selectedModel.model} ${item.label}`}/><span>{item.label}</span>{selected&&<b aria-hidden="true">✓</b>}</button>;})}</div> : <p>Primero selecciona un modelo para ver sus colores disponibles.</p>}</fieldset>
            {selectedProduct&&<div className="manualSizeChoices"><span>Toca una talla o escribe una media talla</span><div role="group" aria-label="Tallas rápidas">{suggestedSizes.map(size=>{const row=variantStock.find(row=>Number(row.size)===size);const left=row?availableForRegistration(row.stock,{productId:Number(productId),color,size},manualItems):null;return <button type="button" key={size} aria-pressed={Number(manualSize)===size} disabled={left===0} onClick={()=>setManualSize(String(size))}>{size}{left!==null&&<small>{left} disp.</small>}</button>;})}</div><p role="status">{stockView.id!==productId||stockView.loading?"Consultando disponibilidad…":stockView.error?"No se pudo consultar el stock. Se verificará al guardar.":!manualSize?"Elige la talla para consultar su disponibilidad.":availableStock===null?"Esta talla no tiene stock registrado. Confirma disponibilidad con almacén.":`${availableStock} ${availableStock===1?"par disponible":"pares disponibles"} para agregar. Ya descontamos los que incluiste en este pedido.`}</p></div>}
            <button type="button" className="addManualItem" disabled={!selectedProduct || !color || !isValidShoeSize(Number(manualSize)) || (availableStock!==null&&quantity>availableStock)} onClick={()=>{addManualItem();window.setTimeout(()=>productSearchRef.current?.focus(),0);}}>+ AGREGAR CALZADO AL PEDIDO</button>
          </div>
          <div className="manualItems">{manualItems.length?<>{manualItems.map((item,index)=>{const product=manualOrderCatalog.find((entry)=>entry.id===item.productId);const image=product?.colors.find((entry)=>entry.name===item.color)?.image||product?.image;return <article key={`${item.productId}-${item.color}-${item.size}-${item.price}`}><img src={image} alt=""/><div><b>{product?.code} · {product?.model}</b><span>{item.color} · Talla {item.size} · Cantidad {item.quantity}</span><span>Precio por par: S/ {Number(item.price ?? product?.price ?? 0).toFixed(2)}</span><strong>S/ {(Math.round(Number(item.price ?? product?.price ?? 0)*100)*item.quantity/100).toFixed(2)}</strong></div><button type="button" aria-label="Quitar calzado" onClick={()=>setManualItems((current)=>current.filter((_,position)=>position!==index))}>×</button></article>})}</>:<p>Los calzados agregados aparecerán aquí.</p>}</div>
        </section>
        <section id="registration-payment" className="manualStep manualPaymentStep">
          <header><b>3</b><div><h3>Pago y responsable</h3><p>Confirma los estados y adjunta el comprobante.</p></div></header>
          <div className="manualPaymentFields">
            <label>NOMBRE DEL VENDEDOR<input name="seller" maxLength={120} placeholder="Quién atendió al cliente (opcional)" /></label>
            <label>MONTO RECIBIDO (S/) *<input name="initialPayment" type="number" min="0.01" max={manualTotal || undefined} step="0.01" value={initialPayment} onChange={event=>setInitialPayment(event.target.value)} required/><small>Registra el adelanto o el pago completo. El saldo y el estado de pago se calculan con este monto.</small></label>
            <label>ESTADO DEL ENVÍO<select name="shippingStatus" data-status="Empacado" defaultValue="Empacado"><option>Empacado</option></select><small>Después de registrar, separa y revisa los pares para habilitar el envío.</small></label>
            <label className={`adminDropPhoto ${dragging ? "dragging" : ""}`} onDragOver={(event: DragEvent<HTMLLabelElement>) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} tabIndex={0} onDrop={(event: DragEvent<HTMLLabelElement>) => { event.preventDefault(); void acceptProof(proofTransferSources(event.dataTransfer)); }}><input type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => { const files=Array.from(event.target.files||[]); if(files.length)void acceptProof(files); event.target.value = ""; }}/><b>COMPROBANTE YAPE *</b><span>{proofLoading ? "Cargando imagen…" : proof.length ? `✓ ${proof.length} capturas · pega o arrastra más` : "Pega la imagen con Ctrl+V / Cmd+V, arrástrala o toca para elegirla"}</span><small>Hasta 10 capturas · JPG, PNG o WEBP · máximo 5 MB cada una</small><small>Ingresa la suma de los pagos de todas las capturas en el monto recibido.</small></label>
            <ProofPreviews files={proof} remove={initialProofs.remove} disabled={working==="create"}/>{proofError && <p className="manualProofError" role="alert">{proofError}</p>}
          </div>
        </section>
      </div>
      <footer className="manualOrderFooter"><div className="manualFooterSummary"><strong>{manualItems.reduce((sum,item)=>sum+item.quantity,0)} {manualItems.reduce((sum,item)=>sum+item.quantity,0)===1?"par":"pares"} · S/ {manualTotal.toFixed(2)}</strong><small>Saldo: S/ {Math.max(0,manualTotal-(Number(initialPayment)||0)).toFixed(2)}</small></div>{registrationError&&<p className="manualRegistrationError" role="alert">{registrationError}</p>}<button type="button" className="clearManualOrder" disabled={working==="create"} onClick={()=>{createRequestKey.current="";setRegistrationError("");setCustomerName("");setCustomerDni("");setCustomerPhone("");setCustomerAgency("");setCodeSearch("");setProductId("");setColor("");setManualSize("");setQuantity(1);setManualPrice("");setManualItems([]);initialProofs.reset();setProofError("");setInitialPayment("50");}}>LIMPIAR</button><button className="saveManualOrder" disabled={working === "create" || proofLoading || !manualItems.length || !proof.length}>{working === "create" ? "GUARDANDO…" : "GUARDAR PEDIDO"}</button></footer>
    </form>}
    {area === "resumen" && <MonthlyOrderSummary orders={orderList} now={now} amountsHidden={amountsHidden}/>}
    {canManage && area === "caja" && <DailyCash selectedDate={saleDate} refreshToken={(lastUpdated?.getTime() || 0) + cashRevision}/>}
    {canManage && area === "inventario" && <div className="ordersInventoryIntro"><div><AdminIcon name="catalog"/><div><h2>Existencias registradas</h2><p>Consulta el stock y abre la ficha de una variante para actualizar sus unidades.</p></div></div><button type="button" className="inventoryToggle" onClick={() => void toggleInventory()}>{showInventory ? "Cerrar existencias" : "Consultar existencias"}</button></div>}
    {canManage && area === "inventario" && <Replenishment refreshToken={(lastUpdated?.getTime() || 0) + cashRevision}/>}
    {area === "avisos" && <section className="ordersPushSettings"><PushSettings/></section>}
    {area === "resumen" &&
    <section className="ordersAttention" aria-label="Pendientes de atender">
      <div className="ordersAttentionHeading"><div><h2>Pendientes de atender <span>{attentionCounts.any}</span></h2><p>{attentionCounts.any ? "Elige una tarea para ver los pedidos que necesitan atención." : "Todo al día. No tienes pedidos pendientes de atender."}</p></div><button type="button" aria-pressed={statusFilter === "Pendientes"} onClick={() => selectAttention("Pendientes", "pedidos")}>Ver pendientes</button></div>
      <div className="ordersAttentionCards">
        <button type="button" aria-pressed={statusFilter === "Por validar"} onClick={() => selectAttention("Por validar", "pagos")}><span><PanelIcon name="paid"/>Pagos por validar</span><strong>{attentionCounts.review}</strong><small>Comprobantes pendientes de revisión</small></button>
        <button type="button" aria-pressed={statusFilter === "Por enviar"} onClick={() => selectAttention("Por enviar", "envios")}><span><PanelIcon name="delivery"/>Pedidos por enviar</span><strong>{attentionCounts.shipping}</strong><small>Empacados, listos para continuar</small></button>
        <button type="button" aria-pressed={statusFilter === "Saldo pendiente"} onClick={() => selectAttention("Saldo pendiente", "pagos")}><span><PanelIcon name="balance"/>Saldos pendientes</span><strong>{attentionCounts.balance}</strong><small>Pedidos con un importe por cobrar</small></button>
      </div>
    </section>}
    {showInventory && <section className="inventoryPanel" hidden={area !== "inventario"}><div><small>CONTROL DE EXISTENCIAS</small><h2>Stock por modelo, color y talla</h2></div><form onSubmit={saveInventory}><label className="inventoryModel">MODELO<select value={inventoryProductId} onChange={(event)=>{const product=manualOrderCatalog.find((item)=>String(item.id)===event.target.value);setInventoryProductId(event.target.value);setInventoryColor(product?.colors[0]?.name||"");}} required><option value="">Seleccionar</option>{manualOrderCatalog.map((product)=><option key={product.id} value={product.id}>{product.code} · {product.model}</option>)}</select></label>{inventoryProduct && <fieldset className="inventoryColors"><legend>ELIGE EL COLOR POR SU FOTO</legend>{inventoryProduct.colors.map((item)=><button type="button" className={inventoryColor===item.name?"selected":""} onClick={()=>setInventoryColor(item.name)} key={`${item.name}-${item.image}`}><img src={item.image||inventoryProduct.image} alt={`${inventoryProduct.model} color ${item.name}`}/><span><i style={{background:item.hex}}/>{item.name}</span>{inventoryColor===item.name&&<b>✓</b>}</button>)}</fieldset>}<label>TALLA<input value={inventorySize} onChange={(event)=>setInventorySize(event.target.value)} type="number" min="30" max="50" step="0.5" required/></label><label>UNIDADES<input value={inventoryStock} onChange={(event)=>setInventoryStock(event.target.value)} type="number" min="0" max="10000" required/></label><button disabled={working==="inventory"}>{working==="inventory"?"GUARDANDO…":"GUARDAR STOCK"}</button></form><input className="inventorySearch" value={inventorySearch} onChange={(event)=>setInventorySearch(event.target.value)} placeholder="Buscar por código, modelo, color o talla"/><div className="inventoryList">{visibleInventory.length?visibleInventory.map((row,index)=>{const product=manualOrderCatalog.find((item)=>item.id===row.product_id);return <article key={`${row.product_id}-${row.color}-${row.size}-${index}`} className={row.stock<=2?"low":""}><b>{product?.code} · {product?.model||"Modelo"}</b><span>{row.color} · Talla {row.size}</span><strong>{row.stock} unidades</strong><div className="inventoryItemActions"><button type="button" onClick={()=>editInventory(row)}>EDITAR</button><button type="button" onClick={()=>deleteInventory(row)}>ELIMINAR</button></div></article>}):<p>{inventory.length?"No hay existencias que coincidan.":"Aún no has registrado existencias."}</p>}</div></section>}
    {sellerReport && (() => { const reportMap = new Map<string, { vendor: string; orders: number; pairs: number; sales: number }>(); for (const order of orderList) { if (!order.createdAt.startsWith(sellerMonth)) continue; const vendorKey = order.seller.trim() || "SIN VENDEDOR"; const row = reportMap.get(vendorKey) || { vendor: vendorKey, orders: 0, pairs: 0, sales: 0 }; row.orders += 1; row.pairs += order.products.reduce((sum, product) => sum + (Number(product.quantity) || 0), 0); row.sales += order.total; reportMap.set(vendorKey, row); } const report = [...reportMap.values()].sort((a, b) => b.pairs - a.pairs); const monthLabel = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric" }).format(new Date(`${sellerMonth}-01T12:00:00`)); const totalPairs = report.reduce((sum, row) => sum + row.pairs, 0); const totalSales = report.reduce((sum, row) => sum + row.sales, 0); return <section className="inventoryPanel sellerReport"><div><small>REPORTE MENSUAL</small><h2>Pares vendidos por vendedor · {monthLabel}</h2></div><label className="sellerMonth">MES<input type="month" value={sellerMonth} max={new Date().toISOString().slice(0, 7)} onChange={(event) => setSellerMonth(event.target.value || new Date().toISOString().slice(0, 7))} /></label>{report.length ? <div className="inventoryList"><table className="adminTable"><thead><tr><th>Vendedor</th><th>Pedidos</th><th>Pares vendidos</th><th>S/ ventas</th></tr></thead><tbody>{report.map((row) => <tr key={row.vendor}><td><b>{row.vendor}</b></td><td>{row.orders}</td><td>{row.pairs}</td><td>S/ {row.sales.toFixed(2)}</td></tr>)}</tbody></table></div> : <p>No hay pedidos registrados en {monthLabel}.</p>}<p className="sellerReportTotal"><b>{totalPairs} pares</b> · S/ {totalSales.toFixed(2)} en total</p></section>; })()}
    <section className="orderFilters" aria-label="Filtros de pedidos" hidden={!isListArea}>
      <div className="ordersCategoryHeading"><h2>{area === "pagos" ? "Control de pagos" : area === "preparacion" ? "Cola de almacén" : area === "envios" ? "Etapas del envío" : "Listado de pedidos"}</h2><span>Los filtros de estado se conservan por categoría</span></div>
      <div className="ordersCategoryFilters" role="group" aria-label="Filtrar categoría de pedidos">{(area === "pagos" ? [{label: "Todos", field: "task", value: "Todos"}, {label: "Por validar", field: "task", value: "Por validar"}, {label: "Saldo pendiente", field: "task", value: "Saldo pendiente"}, {label: "Pago concluido", field: "payment", value: "Pago concluido"}] : area === "preparacion" ? [{label: "En almacén", field: "task", value: "Todos"}, {label: "Por separar", field: "task", value: "Por separar"}, {label: "Separados", field: "task", value: "Separado"}] : area === "envios" ? [{label: "Todas las etapas", field: "task", value: "Todos"}, ...shippingFilters.slice(1).map(value => ({label: value, field: "shipping", value}))] : [{label: "Todos", field: "task", value: "Todos"}, {label: "Pendientes", field: "task", value: "Pendientes"}, {label: "Demorados", field: "task", value: "Demorados"}, {label: "Datos por completar", field: "task", value: "Datos pendientes"}]).map(option => {
        const selected = option.field === "task" ? statusFilter === option.value && paymentFilter === "Todos" && shippingFilter === defaultsFor(area).shipping : option.field === "payment" ? paymentFilter === option.value && statusFilter === "Todos" && shippingFilter === defaultsFor(area).shipping : shippingFilter === option.value && statusFilter === "Todos" && paymentFilter === "Todos";
        return <button key={`${option.field}-${option.value}`} type="button" aria-pressed={selected} onClick={() => {setFiltersByArea(current => ({...current, [area]: {...defaultsFor(area), [option.field]: option.value}})); setPageNumber(1); setExpandedOrder(null);}}>{option.label}</button>;
      })}</div>
      <div className="orderFiltersMain">
        <label className="orderFilterSearch" htmlFor="order-search">Buscar pedido<input id="order-search" type="search" value={search} onChange={(event) => {setSearch(event.target.value); setPageNumber(1); setExpandedOrder(null);}} placeholder={searchByNumber ? "N.º de pedido" : "N.º, cliente, DNI o agencia…"}/></label>
        <label className="orderShoeCodeFilter" htmlFor="order-shoe-code">Código de calzado
          <input id="order-shoe-code" type="search" list="order-shoe-codes" value={shoeCodeFilter} onChange={event => {setShoeCodeFilter(event.target.value); setPageNumber(1); setExpandedOrder(null);}} placeholder="Escribe o elige: 070, 255 D…" aria-describedby="order-shoe-code-help"/>
          <datalist id="order-shoe-codes">{availableShoeCodes.map(([code, models]) => <option key={code} value={code}>{[...models].join(" / ")}</option>)}</datalist>
          <small id="order-shoe-code-help">Códigos de los pedidos con los filtros actuales. Deja vacío para ver todos.</small>
        </label>
        <label className="orderFilterDate" htmlFor="sale-date">Fecha de venta<input id="sale-date" type="date" value={saleDate} onChange={(event) => selectSaleDate(event.target.value)}/></label>
        <label htmlFor="order-payment-filter">Pago<select id="order-payment-filter" value={paymentFilter} onChange={event=>changeStatusFilter("payment",event.target.value)}>{paymentFilters.map(option=><option key={option} value={option}>{option}</option>)}</select></label>
        <label htmlFor="order-shipping-filter">Envío<select id="order-shipping-filter" disabled={area === "preparacion"} value={shippingFilter} onChange={event=>changeStatusFilter("shipping",event.target.value)}>{shippingFilters.map(option=><option key={option} value={option}>{option}</option>)}</select></label>
      </div>
      <div className="orderFiltersShortcuts" aria-label="Fechas rápidas">
        <button type="button" aria-pressed={saleDate === todayDate} onClick={()=>selectSaleDate(todayDate)}>Hoy</button><button type="button" aria-pressed={saleDate === yesterdayDate} onClick={()=>selectSaleDate(yesterdayDate)}>Ayer</button><button type="button" aria-pressed={!saleDate} onClick={()=>selectSaleDate("")}>Todas las fechas</button><span>Horario de Perú</span>
      </div>
      <div className="orderFiltersFooter">
        <p className="orderFiltersResult" role="status"><b>{visible.length} {visible.length === 1 ? "pedido" : "pedidos"} · {warehousePairs} {warehousePairs === 1 ? "par" : "pares"}</b><span>{saleDateLabel}{selectedFilterLabel !== "Todos" ? ` · ${selectedFilterLabel}` : ""}</span></p>
        <button type="button" className="orderFiltersReset" disabled={!hasActiveFilters} onClick={clearOrderFilters}>Limpiar filtros</button>
        <details className="orderMoreFilters" open={moreFilters} onToggle={event => setMoreFilters(event.currentTarget.open)}>
          <summary>Más filtros{(statusFilter !== "Todos" || searchByNumber) && <b>Activos</b>}</summary>
          <div className="orderAdvancedFields">
            <label className="orderTaskFilter">Almacén y pendientes<select value={statusFilter} onChange={event=>{setStatusFilter(event.target.value); setPageNumber(1); setExpandedOrder(null);}}>{["Todos", "Por separar", "Separado", "Demorados", "Datos pendientes", "Pendientes", "Por validar", "Por enviar", "Saldo pendiente"].map(status=><option key={status}>{status}</option>)}</select></label>
            <label className="orderSearchScope">Buscar en<select className="orderSearchMode" value={searchByNumber ? "number" : "all"} onChange={event=>{setSearchByNumber(event.target.value === "number"); setPageNumber(1); setExpandedOrder(null);}}><option value="all">Todos los datos</option><option value="number">Solo N.º de pedido</option></select></label>
            <section className="delayControls" aria-label="Avisos de pedidos demorados"><div><b>Avisar pedidos demorados</b><p>Plazos para destacar pedidos en almacén o en tránsito.</p></div><label>Almacén: desde<input type="number" min={1} max={90} step={1} value={warehouseDays} onChange={event=>changeDelay("warehouse",event.target.valueAsNumber)}/> días</label><label>En tránsito: desde<input type="number" min={1} max={90} step={1} value={transitDays} onChange={event=>changeDelay("transit",event.target.valueAsNumber)}/> días</label></section>
          </div>
        </details>
      </div>
    </section>
    {isListArea && canManage && <div className="ordersExportBar"><span><AdminIcon name="shield" size={15}/>Los cambios se guardan desde la gestión de cada pedido.</span><a className="excelButton" href={`/api/admin/orders/export${saleDate ? `?date=${saleDate}` : ""}`}>{saleDate ? "Exportar día elegido" : "Exportar pedidos"}<AdminIcon name="external" size={14}/></a></div>}
    {area === "preparacion" && !saleDate && <p className="ordersWarehouseHint"><AdminIcon name="catalog" size={18}/>Elige una fecha de venta para agrupar los calzados, descargar la hoja de almacén y generar etiquetas con QR.</p>}
    {area === "preparacion" && saleDate && <section className="warehousePanel" aria-label="Lista para separar en almacén"><details key={saleDate}><summary>Lista de almacén · {saleDateLabel} · {visible.length} pedidos · {warehousePairs} pares</summary><p>Agrupados por modelo, color y talla según los filtros actuales. En “Más filtros”, elige “Por separar” para preparar únicamente los pedidos pendientes de almacén.</p><button type="button" className="warehouseDownload" disabled={!visible.length || Boolean(working)} onClick={()=>void downloadWarehouse()}>{working==="warehouse-pdf"?"PREPARANDO FOTOS…":"DESCARGAR HOJA DE ALMACÉN CON FOTOS"}</button><button type="button" className="warehouseDownload" disabled={!visible.length||Boolean(working)} onClick={()=>printLabels(visible)}>ETIQUETAS CON QR · {warehousePairs} PARES</button>{warehouseRows.length ? <div className="warehouseTableWrap"><table><thead><tr><th>Calzado</th><th>Color</th><th>Talla</th><th>Pares</th><th>Pedidos</th></tr></thead><tbody>{warehouseRows.map((row, index) => <tr key={index}><td><div className="warehouseProduct">{row.image&&<img src={row.image} alt={row.model} loading="lazy"/>}<b>{row.code ? `${row.code} · ` : ""}{row.model}</b></div>{row.gender && <small>{row.gender}</small>}</td><td>{row.color}</td><td>{row.size}</td><td><strong>{row.quantity}</strong></td><td>{row.orderIds.join(", ")}</td></tr>)}</tbody></table></div> : <p>No hay calzados para los filtros seleccionados.</p>}<div className="warehouseReadyList">{visible.filter(order=>order.shippingStatus==="Empacado").map(order=><label key={order.id}><input type="checkbox" checked={Boolean(order.preparation?.separated)} disabled={Boolean(working)} onChange={()=>void markPreparation(order)}/><span><b>{order.id} · {order.fullName}</b><small>{order.products.reduce((sum,item)=>sum+item.quantity,0)} pares · {order.preparation?.separated?"Separado":"Por separar"}</small></span></label>)}</div>{visible.some((order) => !order.products.length) && <p>Hay pedidos sin productos detallados. Revisa su detalle antes de separar los calzados.</p>}</details></section>}
    <section className="ordersResults" hidden={!isListArea} id="orders-list" aria-label="Lista de pedidos" aria-busy={search !== deferredSearch}>
      <div className="ordersListHeading"><div><h2>{["Pendientes", "Por validar", "Por enviar", "Saldo pendiente"].includes(statusFilter) ? statusFilter : area === "pagos" ? "Pedidos y pagos" : area === "preparacion" ? "Pedidos en almacén" : area === "envios" ? "Seguimiento de envíos" : "Todos los pedidos"} <span>{visible.length}</span></h2><p>{visible.length ? `Mostrando ${pagination.start + 1}–${pagination.start + pagination.items.length} de ${visible.length} pedidos` : "No se encontraron pedidos"}</p></div><div className="ordersRefresh"><button type="button" onClick={() => void refresh()} disabled={refreshPaused || refreshing}>{refreshing ? "Actualizando…" : "Actualizar pedidos"}</button><small role="status">{refreshPaused ? "Actualización pausada mientras gestionas" : lastUpdated ? `Actualizado a las ${lastUpdated.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}` : "Pulsa Actualizar pedidos para ver los cambios"}</small></div></div>
      {refreshError && <p className="ordersRefreshError" role="alert">{refreshError}</p>}
      <div className="ordersCardList">
      {pagination.items.map((order) => <article className={`orderCard ${expandedOrder === order.id ? "isExpanded" : ""}`} key={order.id}>
        <div className="orderCardTop"><span className="orderCardId">{order.id}</span>{expandedOrder === order.id && <span className="orderWorkingBadge">TRABAJANDO ESTE PEDIDO</span>}<time dateTime={order.createdAt}>Venta: {orderDate.format(new Date(order.createdAt))}</time></div>
        <div className="orderStatusOverview" aria-label="Estado del pedido">
          <div className={`orderStatusBadge ${order.paymentStatus === "Pago concluido" ? "isPaid" : "isDue"}`}><small>PAGO</small><strong>{order.paymentStatus}</strong></div>
          <div className="orderStatusBadge" data-shipping={order.shippingStatus}><small>ENVÍO</small><strong>{order.shippingStatus}</strong></div>
        </div>
        <div className="orderCardBody">
          <div className="orderCustomer"><h3>{order.fullName}</h3><p>DNI {order.dni} · {order.phone}</p><span>Shalom · {order.shalomAgency}</span></div>
          <div className="orderProductsSummary">
            <ul className="orderProductsList" aria-label={`Calzados del pedido ${order.id}`}>
              {order.products.map((product, index) => <li className="orderProductPreview" key={index}>
                {product.image ? <img src={orderImageUrl(product.image)} alt={`${product.model} · ${product.color}`} width={60} height={60} loading="lazy" decoding="async" onError={event=>{if(event.currentTarget.getAttribute("src")!==product.image)event.currentTarget.setAttribute("src",product.image);}}/> : <span className="orderProductPlaceholder" aria-hidden="true">R</span>}
                <div><b>{orderProductLabel(product)}</b><small>Color: {product.color || "—"} · Talla {product.size || "—"}</small><small>{product.quantity} {product.quantity === 1 ? "par" : "pares"}</small></div>
              </li>)}
            </ul>
            {order.products.length > 1 && <small className="orderProductsTotal">{order.products.reduce((sum, item) => sum + item.quantity, 0)} pares en total · {order.products.length} productos</small>}
            {!order.products.length && <p>Sin calzados detallados</p>}
          </div>
          <div className="orderAmounts"><span>Total <b>S/ {order.total.toFixed(2)}</b></span><span className={order.balance > 0 ? "hasBalance" : "noBalance"}>Saldo <b>S/ {order.balance.toFixed(2)}</b></span></div>
        </div>
        <DelayBadge order={order} now={now} warehouseDays={warehouseDays} transitDays={transitDays}/>
        {orderMissingData(order).length > 0 && <div className="orderMissingData"><b>Por completar:</b> {orderMissingData(order).join(" · ")}</div>}
        {order.shippingStatus === "Empacado" && <div className={`orderPreparation ${order.preparation?.separated?"isSeparated":""}`}><div><b>{order.preparation?.separated?"Separado en almacén":"Por separar en almacén"}</b>{order.preparation?.at && <small>{order.preparation.by} · {orderDate.format(new Date(order.preparation.at))}</small>}</div>{!order.preparation?.separated && <button type="button" disabled={Boolean(working)} onClick={() => void markPreparation(order)}>{working === `warehouse-${order.id}` ? "Guardando…" : "Marcar separado"}</button>}</div>}
        <div className="orderCardActions">{nextOrderAction(order).kind !== "separate" && <button type="button" className="orderNextAction" disabled={Boolean(working)} onClick={()=>runNextAction(order)}>{working===`warehouse-${order.id}`?"Guardando…":nextOrderAction(order).label}</button>}<button className="orderManageButton" type="button" aria-expanded={expandedOrder === order.id} aria-controls={`manage-${order.id}`} onClick={() => {setManageTab(0);setExpandedOrder(expandedOrder === order.id ? null : order.id);}}>{expandedOrder === order.id ? "Cerrar gestión" : "Gestionar"}</button><details className="orderCardMore"><summary>Más opciones</summary><div>{order.shippingStatus==="Empacado"&&order.preparation?.separated&&<button type="button" disabled={Boolean(working)} onClick={()=>void markPreparation(order)}>Volver a por separar</button>}<button type="button" onClick={() => setDetailOrder(order)}>Ver detalle</button><button type="button" disabled={working.startsWith("pdf-")} onClick={() => copyDetailImage(order)}>{working === `pdf-copy-${order.id}` ? "Copiando…" : "Copiar pedido con fotos"}</button><button type="button" disabled={Boolean(working)} onClick={()=>printLabels([order])}>Etiquetas con QR</button><button type="button" disabled={working.startsWith("pdf-") || !orderPdfImagesReady(orderToPdf(order))} onClick={() => sendDetailPdf(order)}>{!orderPdfImagesReady(orderToPdf(order)) ? "Preparando fotos…" : "Enviar PDF con fotos"}</button></div></details></div>
        {expandedOrder === order.id && <section className="orderManageGrid" id={`manage-${order.id}`} aria-label={`Gestionar ${order.id}`}>
<OrderManagementTabs initialTab={manageTab}>
<div className="staffManageGroup staffOrderPanel"><div className="staffGroupFields">
<div className="staffCustomerSummary"><div><b>{order.fullName}</b><p>DNI {order.dni} · {order.phone}</p><p>Shalom · {order.shalomAgency}</p></div><button type="button" className="editOrderButton" disabled={Boolean(working)} onClick={() => openEditor(order)}>Editar pedido</button></div>
<div className="orderManageField staffSellerField"><label htmlFor={`seller-${order.id}`}>Vendedor</label><input id={`seller-${order.id}`} className="adminCodeInput" defaultValue={order.seller} placeholder="Nombre del vendedor" aria-label={`Vendedor del pedido ${order.id}`} onBlur={(event) => { const seller = event.target.value.trim().slice(0, 120); if (seller === order.seller) { event.target.value = order.seller; return; } updateTracking(order.id, { seller }); }} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }}/></div>
<div className="orderManageField orderManageWide"><div className="orderProductsHeading"><h4>Calzados · {order.products.reduce((sum,product)=>sum+product.quantity,0)} {order.products.reduce((sum,product)=>sum+product.quantity,0) === 1 ? "par" : "pares"}</h4></div><div className="staffProductRows">{order.products.length ? order.products.map((product,index) => <article key={`${order.id}-${index}`}>
{product.image ? <img src={orderImageUrl(product.image,384)} alt={product.model} loading="lazy" decoding="async" onError={event=>{if(event.currentTarget.getAttribute("src")!==product.image)event.currentTarget.setAttribute("src",product.image);}}/> : <span className="staffProductNoImage">Sin foto</span>}
<div className="staffProductInfo"><b>{product.code ? `${product.code} · ` : ""}{product.model}</b><span><i style={{background:product.colorHex}}/>{product.color}</span></div>
<div className="staffProductSize"><small>Talla</small><b>{product.size}</b></div><div className="staffProductQuantity"><small>Pares</small><b>{product.quantity}</b></div>
{product.productId && (manualOrderCatalog.find((entry) => entry.id === product.productId)?.colors.length || 0) > 1 && <button type="button" className="staffChangeColor" aria-label={`Cambiar color de ${product.model}, talla ${product.size}`} disabled={working === `recolor-${order.id}`} onClick={() => { setRecolorError(""); setRecolorTarget({ order, product, index }); }}>Cambiar color</button>}
</article>) : <span>{order.items}</span>}</div></div>
</div></div>
<div className="staffManageGroup staffPaymentPanel"><div className="staffGroupFields">
<div className="staffPaymentSummary"><div className="staffPaymentAmounts"><span><small>Total</small><b>S/ {order.total.toFixed(2)}</b></span><span><small>Recibido</small><b>S/ {Math.max(0,order.total-order.balance).toFixed(2)}</b></span><span className="staffPaymentBalance"><small>Saldo pendiente</small><b>S/ {order.balance.toFixed(2)}</b></span></div><div className="staffPaymentActions"><button type="button" className="registerPaymentButton" disabled={order.balance<=0||working===order.id} onClick={()=>registerPartialPayment(order)}>{order.balance>0?"+ REGISTRAR PAGO":"PAGADO"}</button><button type="button" className="balanceReminderButton" disabled={order.balance <= 0 || order.paymentStatus === "Pago concluido"} onClick={() => remindBalance(order)}>RECORDAR PAGO</button></div></div>
{order.paymentStatus==="Pago concluido"&&order.balance>0&&<div className="staffPaymentSummary"><p>Este pedido figura como pagado, pero conserva un saldo de S/ {order.balance.toFixed(2)}.</p><button type="button" className="registerPaymentButton" disabled={Boolean(working)} onClick={()=>updateStatus(order.id,{paymentStatus:"Pago concluido"})}>CONFIRMAR PAGO Y DEJAR SALDO EN CERO</button></div>}
<PaymentReceipts orderId={order.id} payments={order.payments||[]}/><div className="staffPaymentReview"><div className="orderManageField"><h4>Comprobante inicial</h4><button type="button" className="viewProofButton" onPointerEnter={() => prepareProof(order.id)} onPointerDown={() => prepareProof(order.id)} onFocus={() => prepareProof(order.id)} onClick={() => setPhotoViewer({ order, type: "initial" })}>VER FOTO</button></div><div className="orderManageField"><h4>Estado del pago</h4><select aria-label={`Estado de pago de ${order.id}`} className={`orderStatus payment-${order.paymentStatus === "Debe" ? "due" : "paid"}`} data-status={order.paymentStatus} value={order.paymentStatus} onChange={(event) => updateStatus(order.id, { paymentStatus: event.target.value as PaymentStatus })}>{paymentStatuses.map((status) => <option key={status}>{status}</option>)}</select></div></div>
<div className="staffPaymentReview"><div className="orderManageField"><h4>Comprobante del saldo</h4>{order.balanceProofReceived ? <button type="button" className="viewProofButton balanceProofButton" onClick={() => setPhotoViewer({ order, type: "balance" })}>VER PAGO</button> : <span className="proofPending">Aún no enviado</span>}</div><div className="orderManageField"><h4>Validación del saldo</h4><select aria-label={`Validación del saldo de ${order.id}`} className={`orderStatus balance-${order.balanceStatus === "Confirmado" ? "confirmed" : order.balanceStatus === "En revisión" ? "review" : "pending"}`} data-status={order.balanceStatus} value={order.balanceStatus} onChange={(event) => updateStatus(order.id, { balanceStatus: event.target.value as BalanceStatus })}>{balanceStatuses.map((status) => <option key={status}>{status}</option>)}</select></div></div>
<OrderAmountsEditor key={`${order.id}-${order.total}-${order.balance}`} total={order.total} balance={order.balance} busy={Boolean(working)} onSave={amounts=>saveOrderAmounts(order.id,amounts)}/>
</div></div>
<div className="staffManageGroup staffShippingPanel"><div className="staffGroupFields">
<div className="orderManageField"><h4>Estado del envío</h4><select aria-label={`Estado de envío de ${order.id}`} className={`orderStatus shipping-${order.shippingStatus === "Retornado" ? "returned" : order.shippingStatus === "Empacado" ? "pending" : order.shippingStatus === "Entregado" ? "delivered" : order.shippingStatus === "En destino" ? "destino" : "enviado"}`} data-status={order.shippingStatus} value={order.shippingStatus} disabled={Boolean(working)} onChange={(event) => updateStatus(order.id, { shippingStatus: event.target.value as ShippingStatus })}>{shippingStatuses.map((status) => <option key={status} disabled={status === "Entregado" ? !["En destino","Entregado"].includes(order.shippingStatus) : ["Enviado","En destino"].includes(status)&&!["Enviado","En destino","Entregado"].includes(order.shippingStatus)&&!dispatchReady(order.products,order.preparation)}>{status}</option>)}</select><small>En destino: llegó a la agencia. Entregado: el cliente ya recibió el calzado.</small>{order.shippingStatus==="Retornado"&&<small>Vuelve a Empacado para separar y revisar nuevamente antes de reenviar.</small>}</div>
<div className="orderManageField"><h4>Guía de envío</h4><input className="adminCodeInput" defaultValue={order.trackingNumber} placeholder="Número de guía" aria-label={`Número de guía de ${order.id}`} onBlur={(event) => updateTracking(order.id, { trackingNumber: event.target.value })}/></div>
<div className="orderManageField"><h4>Código de recojo</h4><input className="adminCodeInput" defaultValue={order.pickupCode} placeholder="Ingresar código" aria-label={`Código de recojo de ${order.id}`} onBlur={(event) => updateTracking(order.id, { pickupCode: event.target.value })}/><small>Visible solo con pago concluido</small></div>
<div className="orderManageField"><h4>Aviso de llegada</h4><button type="button" className="notifyCustomerButton" disabled={order.shippingStatus !== "En destino" || !order.phone.replace(/\D/g, "")} onClick={() => notifyDestination(order)}><span aria-hidden="true">WA</span>{order.shippingStatus === "En destino" ? "AVISAR DESTINO" : "ESPERANDO DESTINO"}</button><small>{order.shippingStatus === "En destino" ? "Abre WhatsApp con el mensaje listo" : "Se habilita al llegar a destino"}</small></div>
{order.shippingStatus==="Empacado"&&<details className="staffDispatchReview" open={!dispatchReady(order.products,order.preparation)}><summary>Revisión para despacho · {dispatchReady(order.products,order.preparation)?"Completa":"Pendiente"}</summary><DispatchChecklist key={`${order.id}-${order.preparation?.version||0}`} order={order} busy={Boolean(working)} onSave={counts=>markPreparation(order,counts)}/></details>}
</div></div>
</OrderManagementTabs>
<div className="staffManageFooter">
<details className="staffQuickHistory"><summary>Historial <span>{order.statusHistory.length}</span></summary><div>{order.statusHistory.length ? [...order.statusHistory].reverse().map((event,index)=><p key={`${event.at}-${index}`}><b>{event.status}</b><small>{new Intl.DateTimeFormat("es-PE",{dateStyle:"short",timeStyle:"short"}).format(new Date(event.at))}</small></p>) : <p>Sin cambios registrados</p>}</div></details>
<details className="staffQuickMore"><summary>Más opciones <span aria-hidden="true">⌄</span></summary><div><button type="button" disabled={working.startsWith("pdf-")} onClick={() => downloadDetailPdf(order)}>Descargar PDF con fotos</button><button type="button" disabled={!order.phone.replace(/\D/g, "")} onClick={() => sendOrderDetail(order)}>Enviar detalle por WhatsApp</button>{canManage&&<button type="button" className="staffCancelOrder" disabled={working === order.id} onClick={() => deleteOrder(order)}>{working === order.id ? "Procesando…" : "Anular pedido"}</button>}</div></details>
<button type="button" className="staffCloseManage" onClick={(event)=>{const trigger=event.currentTarget.closest(".orderCard")?.querySelector<HTMLButtonElement>(".orderManageButton");setExpandedOrder(null);trigger?.focus();}}>Cerrar gestión</button>
</div>
        </section>}
      </article>)}
      </div>
      {!visible.length && <div className="ordersEmpty"><span aria-hidden="true">⌕</span><h3>{orderList.length ? "No encontramos coincidencias" : "Tu primer pedido empieza aquí"}</h3><p>{orderList.length ? "Prueba con otra fecha, nombre, DNI o número de pedido." : "Registra un pedido para empezar a gestionar tus ventas."}</p>{orderList.length > 0 && <button type="button" onClick={clearOrderFilters}>Limpiar filtros</button>}</div>}
      {visible.length > 0 && <nav className="ordersPagination" aria-label="Páginas de pedidos"><span>Página {pagination.page} de {pagination.pageCount}</span><div><button type="button" disabled={pagination.page === 1} onClick={() => { setPageNumber(pagination.page - 1); setExpandedOrder(null); document.getElementById("orders-list")?.scrollIntoView({ block: "start" }); }}>← Anterior</button><button type="button" disabled={pagination.page === pagination.pageCount} onClick={() => { setPageNumber(pagination.page + 1); setExpandedOrder(null); document.getElementById("orders-list")?.scrollIntoView({ block: "start" }); }}>Siguiente →</button></div></nav>}
    </section>
    {paymentOrder&&<div className="paymentEntryModal" role="dialog" aria-modal="true"><form onSubmit={savePartialPayment} onPaste={(event)=>{
      const source=proofTransferSources(event.clipboardData);
      if(source.length){event.preventDefault();void acceptPaymentProof(source);}
    }}><button type="button" className="paymentEntryClose" aria-label="Cerrar abono" disabled={working==="payment"} onClick={closePayment}>×</button><small>NUEVO ABONO</small><h2>{paymentOrder.id}</h2><p>Saldo pendiente: <b>S/ {paymentOrder.balance.toFixed(2)}</b></p><PaymentReceipts orderId={paymentOrder.id} payments={paymentOrder.payments||[]}/><label>MONTO RECIBIDO<input name="amount" type="number" min="0.01" max={paymentOrder.balance} step="0.01" required autoFocus/></label><label className={`adminDropPhoto paymentDropPhoto ${paymentDragging ? "dragging" : ""}`} tabIndex={0}
      onDragOver={(event)=>{event.preventDefault();if(working!=="payment")setPaymentDragging(true);}}
      onDragLeave={()=>setPaymentDragging(false)}
      onDrop={(event)=>{event.preventDefault();void acceptPaymentProof(proofTransferSources(event.dataTransfer));}}
      onKeyDown={(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.currentTarget.querySelector("input")?.click();}}}>
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" disabled={working==="payment"} onChange={(event)=>{const files=Array.from(event.target.files||[]);if(files.length)void acceptPaymentProof(files);event.target.value="";}}/>
      <b>COMPROBANTE</b><span>{paymentProofLoading ? "Cargando imagen…" : paymentProof.length ? `✓ ${paymentProof.length} capturas · pega o arrastra más` : "Arrastra la imagen aquí o pégala con Ctrl+V / Cmd+V"}</span>
      <small>Toca para elegir un archivo · Hasta 10 capturas · JPG, PNG o WEBP · máximo 5 MB cada una</small><small>Ingresa la suma de los pagos de todas las capturas en el monto recibido.</small>

    </label><ProofPreviews files={paymentProof} remove={paymentProofs.remove} disabled={working==="payment"}/>{paymentProof.length>0&&<button type="button" className="paymentProofRemove" disabled={working==="payment"} onClick={resetPaymentProof}>QUITAR TODAS LAS CAPTURAS</button>}
    {paymentProofError&&<p role="alert">{paymentProofError}</p>}{error&&<p role="alert">{error}</p>}
    <button disabled={working==="payment"||paymentProofLoading||!paymentProof.length}>{working==="payment"?"GUARDANDO…":"REGISTRAR ABONO"}</button></form></div>}
    {detailOrder && <div className="orderDetailModal" role="dialog" aria-modal="true" aria-labelledby="orderDetailTitle" onClick={()=>setDetailOrder(null)}><section onClick={(event)=>event.stopPropagation()}><header><div><small>RAHY PERÚ · DETALLE DEL PEDIDO</small><h2 id="orderDetailTitle">Pedido {detailOrder.id}</h2><p>{new Intl.DateTimeFormat("es-PE",{dateStyle:"long",timeStyle:"short"}).format(new Date(detailOrder.createdAt))}</p></div><button type="button" className="detailPdfButton" disabled={working.startsWith("pdf-")} onClick={() => copyDetailImage(detailOrder)}>{working === `pdf-copy-${detailOrder.id}` ? "COPIANDO…" : "COPIAR PEDIDO CON FOTOS"}</button><button type="button" className="detailPdfButton" disabled={working.startsWith("pdf-") || !orderPdfImagesReady(orderToPdf(detailOrder))} onClick={() => sendDetailPdf(detailOrder)}>{!orderPdfImagesReady(orderToPdf(detailOrder)) ? "PREPARANDO FOTOS…" : working === `pdf-${detailOrder.id}` ? "COMPARTIENDO…" : "ENVIAR PDF CON FOTOS"}</button><button type="button" className="detailPdfButton" onClick={() => downloadDetailPdf(detailOrder)}>DESCARGAR PDF CON FOTOS</button><button type="button" className="detailWaButton" disabled={!detailOrder.phone.replace(/\D/g, "")} onClick={() => sendOrderDetail(detailOrder)}>ENVIAR DETALLE POR WHATSAPP</button><button type="button" aria-label="Cerrar detalle" onClick={()=>setDetailOrder(null)}>×</button></header>{pdfShareNotice?.order.id === detailOrder.id && pdfNotice}<div className="detailStatusStrip"><span data-payment={detailOrder.paymentStatus} className={detailOrder.paymentStatus==="Pago concluido"?"ok":"warn"}><small>PAGO</small><b>{detailOrder.paymentStatus}</b></span><span data-shipping={detailOrder.shippingStatus} className={detailOrder.shippingStatus==="Retornado"?"returned":["En destino","Entregado"].includes(detailOrder.shippingStatus)?"ok":"info"}><small>ENVÍO</small><b>{detailOrder.shippingStatus}</b></span><span className={detailOrder.balanceStatus==="Confirmado"?"ok":"warn"}><small>VALIDACIÓN</small><b>{detailOrder.balanceStatus}</b></span></div><div className="orderDetailGrid"><article><h3>Datos del cliente</h3><dl><div><dt>Nombre</dt><dd>{detailOrder.fullName}</dd></div><div><dt>DNI</dt><dd>{detailOrder.dni}</dd></div><div><dt>Teléfono</dt><dd>{detailOrder.phone}</dd></div><div><dt>Agencia de envío</dt><dd>{detailOrder.shalomAgency}</dd></div></dl></article><article><h3>Pago y envío</h3><dl><div><dt>Total</dt><dd>S/ {detailOrder.total.toFixed(2)}</dd></div><div><dt>Saldo pendiente</dt><dd className={detailOrder.balance>0?"amountDue":"amountPaid"}>S/ {detailOrder.balance.toFixed(2)}</dd></div><div><dt>N.º de guía</dt><dd>{detailOrder.trackingNumber||"Pendiente"}</dd></div></dl></article></div><div className="detailProducts"><h3>Calzados ({detailOrder.products.reduce((sum,item)=>sum+item.quantity,0)} unidades)</h3>{detailOrder.products.map((product,index)=><article key={index}>{product.image?<img src={orderImageUrl(product.image,384)} alt={product.model} loading="lazy" decoding="async" onError={event=>{if(event.currentTarget.getAttribute("src")!==product.image)event.currentTarget.setAttribute("src",product.image);}}/>:<span>Sin foto</span>}<div><b>{product.code} · {product.model}</b><small>{product.gender} · {product.category}</small><p><i style={{background:product.colorHex}}/>{product.color} · Talla {product.size} · Cantidad {product.quantity}</p></div><strong>S/ {((product.price||0)*product.quantity).toFixed(2)}</strong></article>)}</div><div className="detailHistory"><h3>Historial del pedido</h3>{[...detailOrder.statusHistory].reverse().map((event,index)=><div key={`${event.at}-${index}`}><i/><span><b>{event.status}</b><small>{new Intl.DateTimeFormat("es-PE",{dateStyle:"medium",timeStyle:"short"}).format(new Date(event.at))}</small></span></div>)}</div>{detailOrder.adminNotes&&<aside><b>NOTAS INTERNAS</b><p>{detailOrder.adminNotes}</p></aside>}<footer><button type="button" onClick={()=>navigator.clipboard.writeText(detailOrder.id)}>COPIAR N.º DE PEDIDO</button><button type="button" onClick={()=>{setDetailOrder(null);openEditor(detailOrder)}}>EDITAR PEDIDO</button></footer></section></div>}
    {editing && <div className="editOrderModal" role="dialog" aria-modal="true"><form onSubmit={saveEdit}><button type="button" className="editClose" onClick={() => setEditing(null)}>×</button><small>EDITAR PEDIDO {editing.id}</small><h2>Corregir información y calzados</h2><div className="editOrderGrid"><label>NOMBRE<input value={editing.fullName} onChange={(event) => setEditing({...editing,fullName:event.target.value})} required/></label><label>DNI<input value={editing.dni} onChange={(event) => setEditing({...editing,dni:event.target.value.replace(/\D/g,"").slice(0,8)})} required/></label><label>TELÉFONO<input value={editing.phone} onChange={(event) => setEditing({...editing,phone:event.target.value})} required/></label><label>AGENCIA DE ENVÍO<ShalomAgencyInput value={editing.shalomAgency} onValueChange={value => setEditing({...editing,shalomAgency:value})} required/></label><label>NOMBRE DEL VENDEDOR<input value={editing.seller} onChange={(event) => setEditing({...editing,seller:event.target.value.slice(0,120)})} placeholder="Quién vendió"/></label><section className="editProducts"><div><b>CALZADOS DEL PEDIDO</b><button type="button" onClick={()=>setEditing({...editing,items:[...editing.items,{productId:manualOrderCatalog[0].id,color:manualOrderCatalog[0].colors[0].name,size:37,quantity:1,price:manualOrderCatalog[0].price}]})}>+ AGREGAR</button></div>{editing.items.map((item,index)=>{const product=manualOrderCatalog.find((entry)=>entry.id===item.productId);const model=catalogModels.find(entry=>entry.productIds.includes(item.productId));const update=(change:Partial<ManualItem>)=>setEditing({...editing,items:editing.items.map((current,position)=>position===index?{...current,...change}:current)});return <article key={index}><label>MODELO<select value={model?.id || item.productId} onChange={(event)=>{const next=manualOrderCatalog.find((entry)=>entry.id===Number(event.target.value));if(next)update({productId:next.id,color:next.colors[0]?.name||"",price:next.price});}}>{catalogModels.map((entry)=><option value={entry.id} key={entry.id}>{entry.code} · {entry.model}</option>)}</select></label><fieldset className="visualColorPicker editColorPicker"><legend>COLOR DEL CALZADO · {item.color}</legend><div>{model?.colors.map((entry)=>{const selected=item.productId===entry.productId&&item.color===entry.name;return <button type="button" key={`${entry.productId}-${entry.name}-${entry.image}`} className={selected?"selected":""} aria-pressed={selected} aria-label={`Elegir ${entry.label} para ${model.model}`} onClick={()=>update({productId:entry.productId,color:entry.name})}><img src={entry.image || model.image} alt={`${model.model} · ${entry.label}`} loading="lazy"/><span>{entry.label}</span>{selected&&<b aria-hidden="true">✓</b>}</button>;})}</div>{product && !product.colors.some((entry)=>entry.name===item.color) && <p>Color guardado: {item.color}. Selecciona su foto para actualizarlo.</p>}</fieldset><label>TALLA<input type="number" min="30" max="50" step="0.5" value={item.size} onChange={(event)=>update({size:Number(event.target.value)})} required/></label><label>CANTIDAD<input type="number" min="1" max="100" value={item.quantity} onChange={(event)=>update({quantity:Number(event.target.value)})} required/></label><label>PRECIO POR PAR (S/)<input type="number" min="0.01" max="1000000" step="0.01" value={item.price ?? product?.price ?? ""} onChange={(event)=>update({price:event.target.value})} required/></label><p>Total del calzado: <b>S/ {((Math.round(Number(item.price ?? product?.price ?? 0)*100)*item.quantity)/100).toFixed(2)}</b></p><button type="button" className="editRemoveProduct" disabled={editing.items.length===1} onClick={()=>setEditing({...editing,items:editing.items.filter((_,position)=>position!==index)})}>QUITAR</button></article>})}<p>Total del pedido: <b>S/ {(editing.items.reduce((sum,item)=>sum+Math.round(Number(item.price ?? manualOrderCatalog.find(product=>product.id===item.productId)?.price ?? 0)*100)*item.quantity,0)/100).toFixed(2)}</b></p></section><label className="editNotes">NOTAS INTERNAS<textarea value={editing.adminNotes} onChange={(event) => setEditing({...editing,adminNotes:event.target.value})} placeholder="Ejemplo: llamar antes de enviar" maxLength={1000}/></label></div>{error&&<p role="alert">{error}</p>}<button className="saveEditButton" disabled={working === editing.id || !editing.items.length}>{working === editing.id ? "GUARDANDO…" : "GUARDAR CAMBIOS"}</button></form></div>}
    {recolorTarget && (() => { const catalogProduct = manualOrderCatalog.find((entry) => entry.id === recolorTarget.product.productId); if (!catalogProduct) return null; const currentProduct = recolorTarget.product; const busy = working === `recolor-${recolorTarget.order.id}`; return <div className="recolorModal" role="dialog" aria-modal="true" aria-labelledby="recolorTitle" onClick={() => setRecolorTarget(null)}><div onClick={(event) => event.stopPropagation()}><button type="button" className="editClose" aria-label="Cerrar" onClick={() => setRecolorTarget(null)}>×</button><small>CAMBIAR COLOR · PEDIDO {recolorTarget.order.id}</small><h2 id="recolorTitle">{catalogProduct.code} · {catalogProduct.model}</h2><div className="recolorPreview"><img src={currentProduct.image || catalogProduct.image} alt={catalogProduct.model}/><div><small>COLOR ACTUAL</small><b><i style={{background: currentProduct.colorHex || currentProduct.color}}/>{currentProduct.color}</b><span>Talla {currentProduct.size} · Cantidad {currentProduct.quantity}</span></div></div><fieldset className="visualColorPicker"><legend>ELIGE EL NUEVO COLOR SEGÚN LA FOTO</legend><div>{catalogProduct.colors.map((item) => <button type="button" key={`${item.name}-${item.image}`} className={currentProduct.color === item.name ? "selected" : ""} disabled={busy} onClick={() => recolorItem(recolorTarget.order, currentProduct, item.name)}><img src={item.image || catalogProduct.image} alt={`${catalogProduct.model} ${item.name}`}/><span>{item.name}</span>{currentProduct.color === item.name && <b>✓</b>}</button>)}</div></fieldset>{recolorError && <p className="recolorError" role="alert">{recolorError}</p>}</div></div>; })()}
    {photoViewer && <div className="proofModal" role="dialog" aria-modal="true" aria-label={`Comprobante ${photoViewer.type === "balance" ? "del saldo" : "Yape inicial"} de ${photoViewer.order.fullName}`} onClick={() => setPhotoViewer(null)}><div className="proofModalCard" onClick={(event) => event.stopPropagation()}><button type="button" className="proofModalClose" aria-label="Cerrar foto" onClick={() => setPhotoViewer(null)}>×</button><div className="proofModalHead"><small>{photoViewer.type === "balance" ? "COMPROBANTE DEL SALDO" : "COMPROBANTE YAPE INICIAL"}</small><h2>{photoViewer.order.fullName}</h2><p>{photoViewer.order.id} · DNI {photoViewer.order.dni}{photoViewer.type === "balance" ? ` · Saldo S/ ${photoViewer.order.balance.toFixed(2)}` : ""}</p></div><div className="proofModalImage">{(()=>{const initial=photoViewer.type==="initial"?photoViewer.order.payments?.find(payment=>payment.kind==="Adelanto"):undefined;return Array.from({length:initial?.proofs?.length||1},(_,index)=><img key={index} src={`/api/admin/orders/proof?id=${encodeURIComponent(photoViewer.order.id)}${photoViewer.type === "balance" ? "&type=balance" : initial?.proofs?.length ? `&type=payment&paymentId=${encodeURIComponent(initial.id)}&index=${index}` : ""}`} alt={`Captura ${index+1} del comprobante ${photoViewer.type === "balance" ? "del saldo" : "inicial"} de ${photoViewer.order.fullName}`} />);})()}</div></div></div>}
  </>;
}
