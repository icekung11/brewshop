import { Link } from 'react-router-dom';
import type { Product } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { DrinkIllustration } from './DrinkIllustration';

interface ProductCardProps {
  product: Product;
}

/**
 * Menu card following the Figma "Brewshop" design: 4:3 rounded photo with a round
 * "+" badge (or "หมด" when unavailable), name + price row, then category · SKU meta.
 */
export function ProductCard({ product }: ProductCardProps) {
  const detailPath = `/menu/${encodeURIComponent(product.id)}`;

  return (
    <article
      className={`brew-product-card ${
        product.available ? '' : 'brew-product-card--unavailable'
      }`}
    >
      <Link
        to={detailPath}
        className="brew-product-link"
        aria-label={`ดูรายละเอียด ${product.name}`}
      >
        <div className="brew-product-media">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} loading="lazy" />
          ) : (
            <DrinkIllustration name={product.name} />
          )}
          <span
            className={`brew-product-badge ${product.available ? '' : 'brew-product-badge--soldout'}`.trim()}
            aria-hidden="true"
          >
            {product.available ? (
              <svg
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              >
                <path d="M5 12h14M12 5v14" />
              </svg>
            ) : (
              'หมด'
            )}
          </span>
        </div>

        <div className="brew-product-body">
          <div className="brew-product-row">
            <h2 className="brew-product-title">{product.name}</h2>
            <span className="brew-price">{formatThb(product.price)}</span>
          </div>
          {(product.categoryName || product.sku) && (
            <p className="brew-product-meta">
              {product.categoryName && <span>{product.categoryName}</span>}
              {product.categoryName && product.sku ? <span aria-hidden="true">·</span> : null}
              {product.sku && <span className="brew-trace-code">{product.sku}</span>}
            </p>
          )}
          {!product.available && (
            <p className="brew-product-meta brew-product-meta--warn">หมดชั่วคราว</p>
          )}
        </div>
      </Link>
    </article>
  );
}
