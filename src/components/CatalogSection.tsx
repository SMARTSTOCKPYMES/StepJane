import React, { useMemo, useState } from 'react';
import { Eye, Plus, Search, X } from 'lucide-react';
import type { Product } from '../types/stepjane';
import { SafeImage } from './SafeImage';

interface CatalogSectionProps {
  products: Product[];
  onAddProduct: (product: Product) => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({ products, onAddProduct }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category)));
    return ['Todos', ...cats];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.isPublic) return false;
      const matchesCat = selectedCategory === 'Todos' || p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.benefits.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <section id="catalogo-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E8E1E0]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#7A5965]">Catálogo Step Jane</p>
          <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C191A]">
            Productos, precios y beneficios
          </h2>
          <p className="mt-2 text-sm text-[#5C5456] max-w-2xl">
            Explora cada fórmula disponible en stock, conoce cómo ayuda a tu piel y agrégala directamente a tu pedido o úsala dentro de tu combo favorito.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#7A7173] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar suero, crema, labios..."
            aria-label="Buscar productos"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
          />
        </div>
      </div>

      {/* Category segmented filter bar */}
      <div className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-2">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                active
                  ? 'bg-[#9D2B53] text-white'
                  : 'bg-[#F3EFEF] text-[#5C5456] hover:text-[#1C191A]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filteredProducts.length === 0 ? (
        <div className="mt-10 py-14 text-center bg-white border border-[#E8E1E0] rounded-2xl">
          <p className="text-sm text-[#5C5456]">No encontramos productos con ese filtro.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Todos');
              setSearchQuery('');
            }}
            className="mt-3 text-xs font-semibold text-[#9D2B53] underline"
          >
            Mostrar todo el catálogo
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const outOfStock = product.stock <= 0;
            return (
              <article
                key={product.id}
                className="bg-white border border-[#E8E1E0] rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="aspect-[4/3] w-full bg-[#F3EFEF] overflow-hidden">
                  <SafeImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full h-full object-cover"
                    fallbackTitle={product.name}
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  {/* Unboxed zero-pill metadata */}
                  <div className="flex items-center gap-2 text-xs text-[#6B6264]">
                    <span>{product.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {outOfStock ? 'Agotado' : `${product.stock} disponibles`}
                    </span>
                  </div>

                  <div className="mt-2 flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-[#1C191A] leading-snug">
                      {product.name}
                    </h3>
                    <span className="font-mono text-base font-semibold text-[#9D2B53] tabular-nums shrink-0">
                      ${product.price.toFixed(2)}
                    </span>
                  </div>

                  <p className="mt-2.5 text-sm text-[#5C5456] leading-relaxed line-clamp-3 flex-1">
                    {product.benefits}
                  </p>

                  <div className="mt-5 pt-4 border-t border-[#F0EAE9] flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailProduct(product)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8E1E0] text-xs font-medium text-[#1C191A] hover:border-[#9D2B53] hover:text-[#9D2B53] transition-colors min-h-[40px]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Beneficios</span>
                    </button>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onAddProduct(product)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C191A] text-white text-xs font-medium hover:bg-[#9D2B53] disabled:opacity-40 disabled:cursor-not-allowed transition-colors min-h-[40px]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{outOfStock ? 'Sin stock' : 'Agregar'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Product Benefits & Guide Modal */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalles de ${detailProduct.name}`}
        >
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden border border-[#E8E1E0]">
            <div className="aspect-[16/10] w-full bg-[#F3EFEF] relative">
              <SafeImage
                src={detailProduct.imageUrl}
                alt={detailProduct.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                aria-label="Cerrar detalles del producto"
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 text-[#1C191A] flex items-center justify-center shadow-sm hover:bg-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-2 text-xs text-[#6B6264]">
                <span>{detailProduct.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Stock: {detailProduct.stock}</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-4">
                <h3 className="font-display text-2xl font-semibold text-[#1C191A]">
                  {detailProduct.name}
                </h3>
                <span className="font-mono text-xl font-semibold text-[#9D2B53] tabular-nums">
                  ${detailProduct.price.toFixed(2)}
                </span>
              </div>

              <div className="mt-4 space-y-3 text-sm text-[#5C5456]">
                <div>
                  <p className="font-semibold text-[#1C191A]">Beneficios principales</p>
                  <p className="mt-1 leading-relaxed">{detailProduct.benefits}</p>
                </div>
                {detailProduct.usageGuide && (
                  <div>
                    <p className="font-semibold text-[#1C191A]">Modo de uso y ayuda</p>
                    <p className="mt-1 leading-relaxed">{detailProduct.usageGuide}</p>
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  disabled={detailProduct.stock <= 0}
                  onClick={() => {
                    onAddProduct(detailProduct);
                    setDetailProduct(null);
                  }}
                  className="flex-1 py-3 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold hover:bg-[#842244] disabled:opacity-40 transition-colors"
                >
                  Agregar al pedido
                </button>
                <button
                  type="button"
                  onClick={() => setDetailProduct(null)}
                  className="px-5 py-3 rounded-lg border border-[#E8E1E0] text-sm font-medium text-[#1C191A] hover:bg-[#F3EFEF]"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
