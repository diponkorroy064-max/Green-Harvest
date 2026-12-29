'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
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
  type BadgeVariant,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api-client';
import {
  fetchPublicCategories,
  fetchPublicCities,
  type PublicCategory,
  type PublicCity,
} from '@/lib/catalog-api';
import {
  archiveFarmerProduct,
  createFarmerProduct,
  createOwnFarmerProfile,
  deleteFarmerProductImage,
  fetchFarmerProducts,
  fetchOwnFarmerProfile,
  setFarmerProductDiscount,
  updateFarmerProduct,
  uploadFarmerProductImage,
  type FarmerProduct,
  type FarmerProfile,
  type ProductStatus,
} from '@/lib/farmer-api';
import { FarmerNav } from './farmer-nav';

const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_IMAGES_PER_PRODUCT = 4;

function getProductStatusBadge(status: ProductStatus): BadgeVariant {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'REJECTED':
      return 'danger';
    case 'ARCHIVED':
      return 'neutral';
  }
}

interface ProductFormState {
  categoryId: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  unitPrice: string;
  unit: string;
  stockQuantity: string;
  grade: string;
  harvestDate: string;
  shelfLifeDays: string;
  cityIds: string[];
}

function createEmptyProductForm(
  defaultCategoryId: string,
  defaultCityIds: string[],
): ProductFormState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    categoryId: defaultCategoryId,
    title: '',
    titleBn: '',
    description: '',
    descriptionBn: '',
    unitPrice: '',
    unit: 'kg',
    stockQuantity: '',
    grade: 'A',
    harvestDate: today,
    shelfLifeDays: '5',
    cityIds: defaultCityIds,
  };
}

function FarmerDashboardInner() {
  const t = useTranslations('Farmer');
  const tDash = useTranslations('Dashboard');
  const tCommon = useTranslations('Common');
  const tAuth = useTranslations('Auth');
  const locale = useLocale();
  const isBn = locale === 'bn';
  const { user } = useAuth();

  const [profile, setProfile] = useState<FarmerProfile | null>(null);
  const [products, setProducts] = useState<FarmerProduct[]>([]);
  const [cities, setCities] = useState<PublicCity[]>([]);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Farmer Profile Form state
  const [farmName, setFarmName] = useState('');
  const [district, setDistrict] = useState('');
  const [bio, setBio] = useState('');
  const [payoutAccountDetails, setPayoutAccountDetails] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Product Create/Edit Form state
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productForm, setProductForm] = useState<ProductFormState>(() =>
    createEmptyProductForm('', []),
  );
  const [savingProduct, setSavingProduct] = useState(false);
  const [productFormError, setProductFormError] = useState<string | null>(null);

  // Image upload state per product
  const [uploadingForId, setUploadingForId] = useState<string | null>(null);
  const [imageErrorByProduct, setImageErrorByProduct] = useState<Record<string, string>>({});

  // Discount state per product
  const [discountPercentByProduct, setDiscountPercentByProduct] = useState<Record<string, string>>(
    {},
  );
  const [discountEndsAtByProduct, setDiscountEndsAtByProduct] = useState<Record<string, string>>(
    {},
  );
  const [savingDiscountForId, setSavingDiscountForId] = useState<string | null>(null);
  const [discountErrorByProduct, setDiscountErrorByProduct] = useState<Record<string, string>>({});

  const handleSaveDiscount = async (product: FarmerProduct) => {
    const rawPercent =
      discountPercentByProduct[product.id] ??
      (product.discountPercent !== null ? String(product.discountPercent) : '');
    const rawEndsAt =
      discountEndsAtByProduct[product.id] ??
      (product.discountEndsAt ? product.discountEndsAt.slice(0, 16) : '');

    const parsedPercent = Number(rawPercent);
    const parsedDate = rawEndsAt ? new Date(rawEndsAt) : null;

    if (
      !Number.isInteger(parsedPercent) ||
      parsedPercent < 1 ||
      parsedPercent > 50 ||
      !parsedDate ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.getTime() <= Date.now()
    ) {
      setDiscountErrorByProduct((prev) => ({
        ...prev,
        [product.id]: t('discountValidationError'),
      }));
      return;
    }

    setDiscountErrorByProduct((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
    setSavingDiscountForId(product.id);
    try {
      const updated = await setFarmerProductDiscount(product.id, {
        discountPercent: parsedPercent,
        discountEndsAt: parsedDate.toISOString(),
      });
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err: unknown) {
      setDiscountErrorByProduct((prev) => ({
        ...prev,
        [product.id]: err instanceof ApiClientError ? err.message : tAuth('genericError'),
      }));
    } finally {
      setSavingDiscountForId(null);
    }
  };

  const handleRemoveDiscount = async (productId: string) => {
    setDiscountErrorByProduct((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setSavingDiscountForId(productId);
    try {
      const updated = await setFarmerProductDiscount(productId, {
        discountPercent: null,
        discountEndsAt: null,
      });
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setDiscountPercentByProduct((prev) => ({ ...prev, [productId]: '' }));
      setDiscountEndsAtByProduct((prev) => ({ ...prev, [productId]: '' }));
    } catch (err: unknown) {
      setDiscountErrorByProduct((prev) => ({
        ...prev,
        [productId]: err instanceof ApiClientError ? err.message : tAuth('genericError'),
      }));
    } finally {
      setSavingDiscountForId(null);
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setGlobalError(null);
    try {
      const [ownProfile, cityList, categoryList] = await Promise.all([
        fetchOwnFarmerProfile(),
        fetchPublicCities(),
        fetchPublicCategories(),
      ]);
      setProfile(ownProfile);
      setCities(cityList);
      setCategories(categoryList);

      if (ownProfile && ownProfile.status === 'APPROVED') {
        const list = await fetchFarmerProducts();
        setProducts(list);
      } else {
        setProducts([]);
      }
    } catch (err: unknown) {
      setGlobalError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setLoading(false);
    }
  }, [tAuth]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGlobalError(null);
    setSavingProfile(true);
    try {
      const created = await createOwnFarmerProfile({
        farmName: farmName.trim(),
        district: district.trim(),
        ...(bio.trim() ? { bio: bio.trim() } : {}),
        ...(payoutAccountDetails.trim()
          ? { payoutAccountDetails: payoutAccountDetails.trim() }
          : {}),
      });
      setProfile(created);
    } catch (err: unknown) {
      setGlobalError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setSavingProfile(false);
    }
  };

  const openCreateForm = () => {
    setEditingProductId(null);
    setProductFormError(null);
    setProductForm(
      createEmptyProductForm(categories[0]?.id ?? '', cities[0] ? [cities[0].id] : []),
    );
    setShowProductForm(true);
  };

  const openEditForm = (product: FarmerProduct) => {
    setEditingProductId(product.id);
    setProductFormError(null);
    setProductForm({
      categoryId: product.categoryId,
      title: product.title,
      titleBn: product.titleBn,
      description: product.description,
      descriptionBn: product.descriptionBn,
      unitPrice: product.unitPrice,
      unit: product.unit,
      stockQuantity: product.stockQuantity,
      grade: product.grade,
      harvestDate: product.harvestDate,
      shelfLifeDays: String(product.shelfLifeDays),
      cityIds: product.cities.map((c) => c.id),
    });
    setShowProductForm(true);
  };

  const toggleFormCity = (cityId: string) => {
    setProductForm((prev) => ({
      ...prev,
      cityIds: prev.cityIds.includes(cityId)
        ? prev.cityIds.filter((id) => id !== cityId)
        : [...prev.cityIds, cityId],
    }));
  };

  const handleSaveProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProductFormError(null);

    if (productForm.cityIds.length === 0) {
      setProductFormError(t('selectCityRequired'));
      return;
    }

    setSavingProduct(true);
    try {
      const payload = {
        categoryId: productForm.categoryId,
        title: productForm.title.trim(),
        titleBn: productForm.titleBn.trim(),
        description: productForm.description.trim(),
        descriptionBn: productForm.descriptionBn.trim(),
        unitPrice: Number(productForm.unitPrice),
        unit: productForm.unit.trim(),
        stockQuantity: Number(productForm.stockQuantity),
        grade: productForm.grade.trim(),
        harvestDate: productForm.harvestDate,
        shelfLifeDays: Number(productForm.shelfLifeDays),
        cityIds: productForm.cityIds,
      };

      const saved = editingProductId
        ? await updateFarmerProduct(editingProductId, payload)
        : await createFarmerProduct(payload);

      setProducts((prev) =>
        editingProductId ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev],
      );
      setShowProductForm(false);
      setEditingProductId(null);
    } catch (err: unknown) {
      setProductFormError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleArchiveProduct = async (productId: string) => {
    try {
      const archived = await archiveFarmerProduct(productId);
      setProducts((prev) => prev.map((p) => (p.id === archived.id ? archived : p)));
    } catch (err: unknown) {
      setGlobalError(err instanceof ApiClientError ? err.message : tAuth('genericError'));
    }
  };

  const handleImageFileChange = async (
    product: FarmerProduct,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageErrorByProduct((prev) => ({ ...prev, [product.id]: '' }));

    if (product.images.length >= MAX_IMAGES_PER_PRODUCT) {
      setImageErrorByProduct((prev) => ({ ...prev, [product.id]: t('maxImagesReached') }));
      return;
    }

    // Client-side 4 MB check before sending any network request
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImageErrorByProduct((prev) => ({ ...prev, [product.id]: t('fileTooLargeError') }));
      return;
    }

    setUploadingForId(product.id);
    try {
      const uploaded = await uploadFarmerProductImage(product.id, file);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, images: [...p.images, uploaded] } : p)),
      );
    } catch (err: unknown) {
      setImageErrorByProduct((prev) => ({
        ...prev,
        [product.id]: err instanceof ApiClientError ? err.message : tAuth('genericError'),
      }));
    } finally {
      setUploadingForId(null);
    }
  };

  const handleDeleteImage = async (productId: string, imageId: string) => {
    try {
      await deleteFarmerProductImage(productId, imageId);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId ? { ...p, images: p.images.filter((img) => img.id !== imageId) } : p,
        ),
      );
    } catch (err: unknown) {
      setImageErrorByProduct((prev) => ({
        ...prev,
        [productId]: err instanceof ApiClientError ? err.message : tAuth('genericError'),
      }));
    }
  };

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <LoadingState label={tCommon('loading')} />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{tCommon('roles.FARMER')}</Badge>
          </div>
          <CardTitle className="mt-1 text-2xl">{tDash('farmerTitle')}</CardTitle>
          {user ? (
            <p className="text-sm font-medium text-brand-800">
              {tDash('welcome', { name: user.name })}
            </p>
          ) : null}
          <CardDescription>{tDash('farmerSubtitle')}</CardDescription>
        </CardHeader>
      </Card>

      <FarmerNav />

      {globalError ? (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {globalError}
        </div>
      ) : null}

      {/* Approval Banner OR Profile Creation Form */}
      {!profile ? (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>{t('profileFormTitle')}</CardTitle>
            <CardDescription>{t('profileFormSubtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateProfile} className="flex flex-col gap-4">
              <Input
                label={t('farmNameLabel')}
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                required
                minLength={2}
              />
              <Input
                label={t('districtLabel')}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                required
                minLength={2}
              />
              <Input
                label={t('bioLabel')}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={1000}
              />
              <Input
                label={t('payoutAccountLabel')}
                value={payoutAccountDetails}
                onChange={(e) => setPayoutAccountDetails(e.target.value)}
                maxLength={255}
              />
              <div>
                <Button type="submit" loading={savingProfile}>
                  {t('createProfileButton')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <div
          role="status"
          className={`mt-6 rounded-xl border p-4 text-sm ${
            profile.status === 'APPROVED'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : profile.status === 'REJECTED'
                ? 'border-red-200 bg-red-50 text-red-950'
                : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          <p className="font-semibold">
            {profile.status === 'APPROVED'
              ? t('bannerApprovedTitle')
              : profile.status === 'REJECTED'
                ? t('bannerRejectedTitle')
                : t('bannerPendingTitle')}
          </p>
          <p className="mt-1">
            {profile.status === 'APPROVED'
              ? t('bannerApprovedDesc')
              : profile.status === 'REJECTED' && profile.rejectionReason
                ? `${t('rejectionReasonLabel')}: ${profile.rejectionReason}`
                : t('bannerPendingDesc')}
          </p>
        </div>
      )}

      {/* Products Section (only when profile is APPROVED) */}
      {profile?.status === 'APPROVED' ? (
        <section aria-labelledby="farmer-products-heading" className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="farmer-products-heading" className="text-xl font-bold text-ink">
              {t('productsTitle')}
            </h2>
            <Button
              variant={showProductForm ? 'outline' : 'primary'}
              size="sm"
              onClick={() => (showProductForm ? setShowProductForm(false) : openCreateForm())}
            >
              {showProductForm ? t('cancelFormButton') : t('newProductButton')}
            </Button>
          </div>

          {showProductForm ? (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle>
                  {editingProductId ? t('editProductTitle') : t('createProductTitle')}
                </CardTitle>
                {editingProductId ? (
                  <CardDescription>{t('reapprovalNotice')}</CardDescription>
                ) : null}
              </CardHeader>
              <CardContent>
                {productFormError ? (
                  <p role="alert" className="mb-3 text-sm font-medium text-red-600">
                    {productFormError}
                  </p>
                ) : null}

                <form
                  onSubmit={handleSaveProduct}
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label htmlFor="product-category" className="text-sm font-medium text-ink">
                      {t('categoryLabel')}
                    </label>
                    <select
                      id="product-category"
                      value={productForm.categoryId}
                      onChange={(e) =>
                        setProductForm((prev) => ({ ...prev, categoryId: e.target.value }))
                      }
                      required
                      className="h-10 w-full rounded-lg border border-line bg-surface-card px-3 text-sm text-ink"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {isBn ? cat.nameBn : cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    label={t('titleEnLabel')}
                    value={productForm.title}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, title: e.target.value }))}
                    required
                    minLength={2}
                  />
                  <Input
                    label={t('titleBnLabel')}
                    value={productForm.titleBn}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, titleBn: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label={t('descEnLabel')}
                    value={productForm.description}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                    required
                    minLength={2}
                  />
                  <Input
                    label={t('descBnLabel')}
                    value={productForm.descriptionBn}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, descriptionBn: e.target.value }))
                    }
                    required
                  />
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    label={t('priceLabel')}
                    value={productForm.unitPrice}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, unitPrice: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label={t('unitLabel')}
                    value={productForm.unit}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, unit: e.target.value }))}
                    required
                  />
                  <Input
                    type="number"
                    step="0.001"
                    min="0"
                    label={t('stockLabel')}
                    value={productForm.stockQuantity}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, stockQuantity: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label={t('gradeLabel')}
                    value={productForm.grade}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, grade: e.target.value }))}
                    required
                  />
                  <Input
                    type="date"
                    label={t('harvestDateLabel')}
                    value={productForm.harvestDate}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, harvestDate: e.target.value }))
                    }
                    required
                  />
                  <Input
                    type="number"
                    min="1"
                    max="3650"
                    label={t('shelfLifeLabel')}
                    value={productForm.shelfLifeDays}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, shelfLifeDays: e.target.value }))
                    }
                    required
                  />

                  <fieldset className="sm:col-span-2">
                    <legend className="text-sm font-medium text-ink">{t('saleCitiesLabel')}</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {cities.map((c) => {
                        const checked = productForm.cityIds.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                              checked
                                ? 'border-brand-700 bg-brand-50 text-brand-900'
                                : 'border-line bg-surface text-ink'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleFormCity(c.id)}
                              className="accent-brand-700"
                            />
                            <span>{isBn ? c.nameBn : c.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="sm:col-span-2">
                    <Button type="submit" loading={savingProduct}>
                      {t('saveProductButton')}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <div className="mt-5">
            {products.length === 0 ? (
              <EmptyState title={t('emptyProductsTitle')} description={t('emptyProductsDesc')} />
            ) : (
              <div className="flex flex-col gap-4">
                {products.map((product) => {
                  const displayTitle = isBn ? product.titleBn : product.title;
                  const imgError = imageErrorByProduct[product.id];
                  const isUploading = uploadingForId === product.id;

                  return (
                    <Card key={product.id}>
                      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <CardTitle>{displayTitle}</CardTitle>
                          <CardDescription>
                            ৳{product.unitPrice} / {product.unit} · {product.stockQuantity}{' '}
                            {product.unit} · {product.grade} · {product.harvestDate}
                          </CardDescription>
                        </div>
                        <Badge variant={getProductStatusBadge(product.status)}>
                          {t(`productStatuses.${product.status}`)}
                        </Badge>
                      </CardHeader>

                      <CardContent className="flex flex-col gap-4">
                        {/* Rejection reason clearly visible */}
                        {product.status === 'REJECTED' && product.rejectionReason ? (
                          <div
                            role="alert"
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900"
                          >
                            <strong>{t('rejectionReasonLabel')}:</strong> {product.rejectionReason}
                          </div>
                        ) : null}

                        {/* One-by-one image gallery & upload */}
                        <div className="rounded-xl border border-line bg-surface p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-ink">
                              {t('imagesTitle', { count: product.images.length })}
                            </span>

                            {product.status !== 'ARCHIVED' &&
                            product.images.length < MAX_IMAGES_PER_PRODUCT ? (
                              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface-card px-3 py-1 text-xs font-medium text-brand-800 hover:bg-brand-50">
                                <span>
                                  {isUploading ? t('uploadingImage') : t('uploadImageLabel')}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={isUploading}
                                  onChange={(e) => void handleImageFileChange(product, e)}
                                  className="sr-only"
                                />
                              </label>
                            ) : null}
                          </div>

                          {imgError ? (
                            <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                              {imgError}
                            </p>
                          ) : null}

                          {product.images.length > 0 ? (
                            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {product.images.map((img) => (
                                <div
                                  key={img.id}
                                  className="relative overflow-hidden rounded-lg border border-line bg-surface-card"
                                >
                                  <img
                                    src={img.url}
                                    alt={displayTitle}
                                    className="aspect-square w-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteImage(product.id, img.id)}
                                    className="w-full border-t border-line bg-surface-card py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                                  >
                                    {t('deleteImageButton')}
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>

                        {/* Discount Controls (does not reset approval) */}
                        {product.status !== 'ARCHIVED' ? (
                          <div className="rounded-xl border border-line bg-surface p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-ink">
                                {t('discountSectionTitle')}
                              </span>
                              {product.discountPercent !== null && product.discountEndsAt ? (
                                <Badge variant="brand">
                                  {t('activeDiscountBadge', {
                                    percent: product.discountPercent,
                                    date: product.discountEndsAt.slice(0, 10),
                                  })}
                                </Badge>
                              ) : null}
                            </div>

                            {discountErrorByProduct[product.id] ? (
                              <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                                {discountErrorByProduct[product.id]}
                              </p>
                            ) : null}

                            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                              <div className="sm:col-span-3">
                                <Input
                                  label={t('discountPercentLabel')}
                                  type="number"
                                  min="1"
                                  max="50"
                                  step="1"
                                  value={
                                    discountPercentByProduct[product.id] ??
                                    (product.discountPercent !== null
                                      ? String(product.discountPercent)
                                      : '')
                                  }
                                  onChange={(e) =>
                                    setDiscountPercentByProduct((prev) => ({
                                      ...prev,
                                      [product.id]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                              <div className="sm:col-span-5">
                                <Input
                                  label={t('discountEndsAtLabel')}
                                  type="datetime-local"
                                  value={
                                    discountEndsAtByProduct[product.id] ??
                                    (product.discountEndsAt
                                      ? product.discountEndsAt.slice(0, 16)
                                      : '')
                                  }
                                  onChange={(e) =>
                                    setDiscountEndsAtByProduct((prev) => ({
                                      ...prev,
                                      [product.id]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                              <div className="flex flex-wrap gap-2 sm:col-span-4">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  loading={savingDiscountForId === product.id}
                                  disabled={savingDiscountForId !== null}
                                  onClick={() => void handleSaveDiscount(product)}
                                >
                                  {t('setDiscountButton')}
                                </Button>
                                {product.discountPercent !== null ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    loading={savingDiscountForId === product.id}
                                    disabled={savingDiscountForId !== null}
                                    onClick={() => void handleRemoveDiscount(product.id)}
                                  >
                                    {t('removeDiscountButton')}
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </CardContent>

                      {product.status !== 'ARCHIVED' ? (
                        <CardFooter>
                          <Button variant="outline" size="sm" onClick={() => openEditForm(product)}>
                            {t('editButton')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleArchiveProduct(product.id)}
                          >
                            {t('archiveButton')}
                          </Button>
                        </CardFooter>
                      ) : null}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      ) : null}
    </main>
  );
}

export function FarmerDashboardView() {
  return (
    <RoleGuard allowedRoles={['FARMER']}>
      <FarmerDashboardInner />
    </RoleGuard>
  );
}
