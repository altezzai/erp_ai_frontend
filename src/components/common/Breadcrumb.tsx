import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export const Breadcrumb: React.FC<{ items: BreadcrumbItem[] }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
    {items.map((item, index) => {
      const isLast = index === items.length - 1;
      return (
        <React.Fragment key={`${item.label}-${index}`}>
          {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
          {item.to && !isLast ? (
            <Link to={item.to} className="text-[#788096] hover:text-[#635BDB] transition">
              {item.label}
            </Link>
          ) : (
            <span className={isLast ? 'font-medium text-[#20243A]' : 'text-[#788096]'}>
              {item.label}
            </span>
          )}
        </React.Fragment>
      );
    })}
  </nav>
);
