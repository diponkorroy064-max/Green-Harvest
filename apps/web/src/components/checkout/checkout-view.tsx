'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  LoadingState,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { ApiClientError } from '@/lib/api-client';
import { fetchPublicCities, type PublicCity } from '@/lib/catalog-api';
import {
  createConsumerAddress,
  fetchConsumerAddresses,
  placeOrder,
  type ConsumerAddress,
  type PlacedOrder,
} from '@/lib/orders-api';
import type { AppDispatch } from '@/store';
import {
  clearCart,
  removeUnavailableForCity,
  selectCartHydrated,
  selectCartItems,
  selectUnavailableItemsForCity,
} from '@/store/cart-slice';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `gh-order-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function CheckoutInner() {
  const t = useTranslations('Checkout');
  const tCart = useTranslations('Cart');
  const tCommon = useTranslations('Common');
  const tAuth = useTranslations('Auth');
  const locale = useLocale() as AppLocale;
  const isBn = locale === 'bn';

  const dispatch = useDispatch<AppDispatch>();
  const hydrated = useSelector(selectCartHydrated);
  const items = useSelector(selectCartItems);

  const [addresses, setAddresses] = useState<ConsumerAddress[]>([]);
  const [cities, setCities] = useState<PublicCity[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [loadingData, setLoadingData] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add address form fields
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [cityId, setCityId] = useState('');
  const [area, setArea] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);

  // Order placement state + idempotency
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

  // Regenerate idempotency key only when the order payload changes
  const payloadSignature = `${selectedAddressId}:${items
    .map((i) => `${i.productId}=${i.quantity}`)
    .sort()
    .join(',')}`;
  const lastSignatureRef = useRef<string>(payloadSignature);
  if (lastSignatureRef.current !== payloadSignature) {
    lastSignatureRef.current = payloadSignature;
    idempotencyKeyRef.current = generateIdempotencyKey();
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchConsumerAddresses(), fetchPublicCities()])
      .then(([addressList, cityList]) => {
        if (!active) return;
        setAddresses(addressList);
        setCities(cityList);

        const defaultAddr = addressList.find((a) => a.isDefault) ?? addressList[0];
        if (defaultAddr) {
          setSelectedAddressId(defaultAddr.id);
        } else {
          setShowAddForm(true);
        }

        if (cityList[0]) {
          setCityId(cityList[0].id);
        }
      })
      .catch(() => {
        if (!active) return;
        setOrderError(tAuth('genericError'));
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [tAuth]);

  const handleSaveAddress = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAddressError(null);
    setSavingAddress(true);

    try {
      const created = await createConsumerAddress({
        cityId,
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        area: area.trim(),
        streetAddress: streetAddress.trim(),
        isDefault: addresses.length === 0,
      });
      setAddresses((prev) => [created, ...prev]);
      setSelectedAddressId(created.id);
      setShowAddForm(false);
      setRecipientName('');
      setPhone('');
      setArea('');
      setStreetAddress('');
    } catch (err: unknown) {
      setAddressError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setSavingAddress(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (submittingRef.current || placing) {
      return;
    }

    if (!selectedAddressId) {
      setOrderError(t('selectAddressError'));
      return;
    }

    submittingRef.current = true;
    setPlacing(true);
    setOrderError(null);

    try {
      const order = await placeOrder(
        {
          addressId: selectedAddressId,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        },
        idempotencyKeyRef.current,
        locale,
      );

      setPlacedOrder(order);
      dispatch(clearCart());
    } catch (err: unknown) {
      setOrderError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      submittingRef.current = false;
      setPlacing(false);
    }
  };

  if (!hydrated || loadingData) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <LoadingState label={tCommon('loading')} />
      </main>
    );
  }

  // Order Confirmation (displays server-computed totals!)
  if (placedOrder) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <Card className="border-brand-300">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">{t('confirmedBadge')}</Badge>
              <Badge variant="warning">{t('codLabel')}</Badge>
            </div>
            <CardTitle className="mt-2 text-2xl">{t('confirmedTitle')}</CardTitle>
            <CardDescription>
              {t('orderNumberLabel')}: <strong>{placedOrder.orderNumber}</strong>
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4 text-sm">
            <div className="rounded-lg border border-line bg-surface p-3">
              <span className="text-xs text-ink-muted">{t('shippingToLabel')}</span>
              <p className="mt-0.5 font-medium text-ink">{placedOrder.shippingAddressSnapshot}</p>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-line pt-3">
              {placedOrder.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-ink">
                    {item.productTitleSnapshot} × {item.quantity}
                  </span>
                  <span className="shrink-0 font-medium text-ink">৳{item.lineTotal}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5 border-t border-line pt-3">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">{tCart('subtotal')}</span>
                <span className="font-medium text-ink">৳{placedOrder.subtotal}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">{tCart('deliveryFee')}</span>
                <span className="font-medium text-ink">৳{placedOrder.deliveryFee}</span>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-line pt-2 text-base">
                <span className="font-semibold text-ink">{t('serverTotalLabel')}</span>
                <span className="text-lg font-bold text-brand-800">৳{placedOrder.totalAmount}</span>
              </div>
            </div>
          </CardContent>

          <CardFooter>
            <Link
              href="/consumer"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
            >
              {t('goToDashboard')}
            </Link>
            <Link
              href="/products"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-line bg-surface-card px-4 text-sm font-medium text-ink hover:bg-brand-50"
            >
              {t('continueShopping')}
            </Link>
          </CardFooter>
        </Card>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <EmptyState
          title={tCart('emptyTitle')}
          description={tCart('emptyDescription')}
          action={
            <Link
              href="/products"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
            >
              {tCart('browseCatalog')}
            </Link>
          }
        />
      </main>
    );
  }

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;
  const unavailableItems = selectedAddress
    ? selectUnavailableItemsForCity(items, selectedAddress.cityId)
    : [];
  const subtotal = items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
  const deliveryFee = selectedAddress ? Number(selectedAddress.city.deliveryFee) : 0;
  const estimatedTotal = subtotal + deliveryFee;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t('subtitle')}</p>
      </div>

      {orderError ? (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {orderError}
        </div>
      ) : null}

      {selectedAddress && unavailableItems.length > 0 ? (
        <div
          role="alert"
          className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-amber-950">{tCart('cityWarningTitle')}</h2>
            <p className="mt-1 text-sm text-amber-900">
              {tCart('cityWarningDescription', {
                city: isBn ? selectedAddress.city.nameBn : selectedAddress.city.name,
                items: unavailableItems.map((i) => (isBn ? i.titleBn : i.title)).join(', '),
              })}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => dispatch(removeUnavailableForCity(selectedAddress.cityId))}
          >
            {tCart('removeUnavailable')}
          </Button>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Delivery Address + COD */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t('addressSectionTitle')}</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowAddForm((prev) => !prev);
                  setAddressError(null);
                }}
              >
                {showAddForm ? t('cancelAddAddress') : t('addAddressToggle')}
              </Button>
            </CardHeader>

            <CardContent className="flex flex-col gap-3">
              {addresses.length === 0 && !showAddForm ? (
                <p className="text-sm text-ink-muted">{t('noAddresses')}</p>
              ) : null}

              {addresses.map((addr) => {
                const isSelected = addr.id === selectedAddressId;
                return (
                  <label
                    key={addr.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors ${
                      isSelected
                        ? 'border-brand-700 bg-brand-50/70'
                        : 'border-line bg-surface hover:bg-brand-50/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="delivery-address"
                      value={addr.id}
                      checked={isSelected}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="mt-1 accent-brand-700"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{addr.recipientName}</span>
                        <span className="text-xs text-ink-muted">{addr.phone}</span>
                      </div>
                      <p className="mt-0.5 text-ink-muted">
                        {addr.streetAddress}, {addr.area},{' '}
                        {isBn ? addr.city.nameBn : addr.city.name}
                      </p>
                    </div>
                  </label>
                );
              })}

              {showAddForm ? (
                <form
                  onSubmit={handleSaveAddress}
                  className="mt-2 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4"
                >
                  {addressError ? (
                    <p role="alert" className="text-xs font-medium text-red-600">
                      {addressError}
                    </p>
                  ) : null}

                  <Input
                    label={t('recipientNameLabel')}
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    required
                    minLength={2}
                  />

                  <Input
                    label={t('phoneLabel')}
                    placeholder={t('phonePlaceholder')}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="checkout-city" className="text-sm font-medium text-ink">
                      {t('cityLabel')}
                    </label>
                    <select
                      id="checkout-city"
                      value={cityId}
                      onChange={(e) => setCityId(e.target.value)}
                      required
                      className="h-10 w-full rounded-lg border border-line bg-surface-card px-3 text-sm text-ink focus:border-brand-700 focus:outline-2 focus:outline-brand-600"
                    >
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {isBn ? c.nameBn : c.name} (৳{c.deliveryFee})
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    label={t('areaLabel')}
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    required
                    minLength={2}
                  />

                  <Input
                    label={t('streetLabel')}
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    required
                    minLength={3}
                  />

                  <Button type="submit" loading={savingAddress}>
                    {t('saveAddressButton')}
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('paymentTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <Badge variant="warning">{t('codLabel')}</Badge>
              </div>
              <p className="text-sm text-ink-muted">{t('codDescription')}</p>
            </CardContent>
          </Card>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>{t('summaryTitle')}</CardTitle>
            </CardHeader>

            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="flex flex-col gap-2">
                {items.map((item) => (
                  <div key={item.productId} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-ink">
                      {isBn ? item.titleBn : item.title} × {item.quantity}
                    </span>
                    <span className="shrink-0 font-medium text-ink">
                      ৳{(Number(item.unitPrice) * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5 border-t border-line pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">{tCart('subtotal')}</span>
                  <span className="font-medium text-ink">৳{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">{tCart('deliveryFee')}</span>
                  <span className="font-medium text-ink">৳{deliveryFee.toFixed(2)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between border-t border-line pt-2 text-base">
                  <span className="font-semibold text-ink">{tCart('estimatedTotal')}</span>
                  <span className="text-lg font-bold text-brand-800">
                    ৳{estimatedTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            </CardContent>

            <CardFooter>
              <Button
                variant="primary"
                size="lg"
                fullWidth
                loading={placing}
                disabled={!selectedAddress || unavailableItems.length > 0 || placing}
                onClick={() => void handlePlaceOrder()}
              >
                {placing ? t('placingOrder') : t('placeOrderButton')}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </main>
  );
}

export function CheckoutView() {
  return (
    <RoleGuard allowedRoles={['CONSUMER']}>
      <CheckoutInner />
    </RoleGuard>
  );
}
