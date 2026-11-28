import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api-client';
import { Button } from '@/shared/ui/atoms/button';
import { Input } from '@/shared/ui/atoms/input';
import { Switch } from '@/shared/ui/atoms/switch';
import { catalogApi } from '../api/catalog.api';
import { useCategories } from '../hooks/useCatalog';
import { Category } from '../types/catalog.types';

export function AdminCategoriesManager() {
  const queryClient = useQueryClient();
  const { data: categories = [], isLoading } = useCategories(true);

  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const createMutation = useMutation({
    mutationFn: () =>
      catalogApi.createCategory({
        name: newName.trim(),
        description: newDescription.trim() || null,
        isActive: true,
      }),
    onSuccess: () => {
      setNewName('');
      setNewDescription('');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Categoría creada');
    },
    onError: (err) =>
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo crear.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: { name?: string; description?: string | null; isActive?: boolean };
    }) => catalogApi.updateCategory(id, payload),
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Categoría actualizada');
    },
    onError: (err) =>
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo actualizar.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => catalogApi.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Categoría eliminada');
    },
    onError: (err) =>
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo eliminar.'),
  });

  const startEditing = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditDesc(cat.description ?? '');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl text-foreground sm:text-3xl">Categorías</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organiza tus líneas de productos naturales para facilitar el filtrado rápido en tienda.
        </p>
      </div>

      {/* Quick Create Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          createMutation.mutate();
        }}
        className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center"
      >
        <Input
          required
          placeholder="Nombre de nueva categoría (ej. Cosmética Botánica)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="sm:max-w-xs"
        />
        <Input
          placeholder="Descripción opcional"
          value={newDescription}
          onChange={(e) => setNewDescription(e.target.value)}
          className="flex-1"
        />
        <Button type="submit" disabled={createMutation.isPending} className="shrink-0">
          <Plus className="h-4 w-4" />
          Agregar categoría
        </Button>
      </form>

      {/* Categories List */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="p-8 text-center font-mono text-xs text-muted-foreground">
            Cargando categorías...
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/45 font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3 font-medium">Categoría</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Descripción</th>
                <th className="px-4 py-3 font-medium text-center">Productos</th>
                <th className="px-4 py-3 font-medium text-center">Activa</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {categories.map((cat) => {
                const isEditing = editingId === cat.id;
                return (
                  <tr key={cat.id} className="hover:bg-secondary/25">
                    <td className="px-4 py-3 font-medium">
                      {isEditing ? (
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-8 text-xs"
                        />
                      ) : (
                        cat.name
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-muted-foreground sm:table-cell">
                      {isEditing ? (
                        <Input
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="h-8 text-xs"
                        />
                      ) : (
                        cat.description || '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs">
                      {cat.productCount ?? 0}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Switch
                        checked={cat.isActive}
                        onCheckedChange={(checked) =>
                          updateMutation.mutate({
                            id: cat.id,
                            payload: { isActive: checked },
                          })
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              updateMutation.mutate({
                                id: cat.id,
                                payload: { name: editName, description: editDesc },
                              })
                            }
                          >
                            <Check className="h-4 w-4 text-primary" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => setEditingId(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => startEditing(cat)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => {
                              if (window.confirm(`¿Eliminar la categoría "${cat.name}"?`)) {
                                deleteMutation.mutate(cat.id);
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
