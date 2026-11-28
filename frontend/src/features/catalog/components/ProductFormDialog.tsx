import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api-client';
import { resolveAssetUrl } from '@/lib/utils';
import { Button } from '@/shared/ui/atoms/button';
import { Input } from '@/shared/ui/atoms/input';
import { Label } from '@/shared/ui/atoms/label';
import { Switch } from '@/shared/ui/atoms/switch';
import { Textarea } from '@/shared/ui/atoms/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/organisms/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/organisms/select';
import { catalogApi } from '../api/catalog.api';
import { Category, Product } from '../types/catalog.types';

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  categories: Category[];
  currencySymbol: string;
}

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
  categories,
  currencySymbol,
}: ProductFormDialogProps) {
  const queryClient = useQueryClient();
  const isEditing = Boolean(product);

  const [categoryId, setCategoryId] = useState<string>('');
  const [name, setName] = useState('');
  const [presentation, setPresentation] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [shortNote, setShortNote] = useState('');
  const [description, setDescription] = useState('');
  const [benefits, setBenefits] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setCategoryId(String(product.categoryId));
      setName(product.name);
      setPresentation(product.presentation);
      setPrice(String(product.price));
      setStock(String(product.stock));
      setShortNote(product.shortNote ?? '');
      setDescription(product.description ?? '');
      setBenefits(product.benefits ?? '');
      setIsFeatured(product.isFeatured);
      setIsActive(product.isActive);
      setImageFile(null);
      setPreviewUrl(resolveAssetUrl(product.imageUrl));
    } else {
      setCategoryId(categories[0] ? String(categories[0].id) : '');
      setName('');
      setPresentation('');
      setPrice('');
      setStock('10');
      setShortNote('');
      setDescription('');
      setBenefits('');
      setIsFeatured(false);
      setIsActive(true);
      setImageFile(null);
      setPreviewUrl(null);
    }
  }, [product, categories, open]);

  const mutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('categoryId', categoryId);
      fd.append('name', name.trim());
      fd.append('presentation', presentation.trim());
      fd.append('price', price);
      fd.append('stock', stock);
      fd.append('shortNote', shortNote.trim());
      fd.append('description', description.trim());
      fd.append('benefits', benefits.trim());
      fd.append('isFeatured', String(isFeatured));
      fd.append('isActive', String(isActive));
      if (imageFile) {
        fd.append('image', imageFile);
      }

      if (product) {
        return catalogApi.updateProduct(product.id, fd);
      }
      return catalogApi.createProduct(fd);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success(isEditing ? 'Producto actualizado' : 'Producto creado');
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Error al guardar el producto.');
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      toast.error('Selecciona una categoría primero.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar producto' : 'Nuevo producto'}</DialogTitle>
          <DialogDescription>
            Completa la ficha comercial y el stock disponible para la tienda pública.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          {/* Image Upload Preview */}
          <div className="flex items-center gap-4 rounded-md border border-border bg-secondary/40 p-3">
            <div className="h-20 w-16 shrink-0 overflow-hidden rounded border border-border bg-secondary">
              {previewUrl ? (
                <img src={previewUrl} alt="Vista previa" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="flex-1">
              <Label htmlFor="prod-image" className="cursor-pointer text-xs font-medium underline">
                Subir fotografía (JPG, PNG o WEBP hasta 8 MB · Se optimiza sola a WebP)
              </Label>
              <input
                id="prod-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="mt-1.5 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-card file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-foreground hover:file:bg-secondary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-name">Nombre del producto *</Label>
              <Input
                id="prod-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Aceite de Orégano Silvestre"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Categoría *</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar categoría" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-pres">Presentación *</Label>
              <Input
                id="prod-pres"
                required
                value={presentation}
                onChange={(e) => setPresentation(e.target.value)}
                placeholder="Ej. Gotero ámbar · 30 ml"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-price">Precio ({currencySymbol}) *</Label>
              <Input
                id="prod-price"
                type="number"
                step="0.01"
                min="0.1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-stock">Stock actual (unidades) *</Label>
              <Input
                id="prod-stock"
                type="number"
                step="1"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-short">Resumen corto para tarjeta</Label>
            <Input
              id="prod-short"
              maxLength={160}
              value={shortNote}
              onChange={(e) => setShortNote(e.target.value)}
              placeholder="Ej. Prensado en frío, cosecha andina libre de aditivos."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-benefits">Propiedades / etiquetas (separadas por · o coma)</Label>
            <Input
              id="prod-benefits"
              maxLength={255}
              value={benefits}
              onChange={(e) => setBenefits(e.target.value)}
              placeholder="Ej. Defensa estacional · Puro 100% · Sin conservantes"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-desc">Descripción detallada</Label>
            <Textarea
              id="prod-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Origen, modo de empleo sugerido e ingredientes..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-secondary/30 px-3.5 py-2.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              Visible en tienda pública
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium">
              <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
              Destacar primero en catálogo
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
