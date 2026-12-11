import React, { useId } from 'react';
import { Pagination } from 'react-bootstrap';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

export const TABLE_PAGE_SIZES = [10, 25, 50];

export function TableDisplayControls({ sortLabel, sortOrder, sortOptions, onSort, pageSize, onPageSize }) {
  const id = useId();
  return (
    <div className="kcq-table-controls">
      <div>
        <label htmlFor={`${id}-sort`}>{sortLabel}</label>
        <select id={`${id}-sort`} className="kcq-input" value={sortOrder}
          onChange={(event) => onSort(event.target.value)}>
          {sortOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-page-size`}>Rows per page</label>
        <select id={`${id}-page-size`} className="kcq-input" value={pageSize}
          onChange={(event) => onPageSize(Number(event.target.value))}>
          {TABLE_PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </div>
    </div>
  );
}

function pageNumbers(current, total) {
  const pages = Array.from({ length: total }, (_, index) => index + 1);
  if (total <= 7) return pages;
  const firstMiddle = Math.max(2, Math.min(current - 1, total - 3));
  const lastMiddle = firstMiddle + 2;
  return [
    1,
    ...(firstMiddle > 2 ? ['earlier'] : []),
    ...pages.slice(firstMiddle - 1, lastMiddle),
    ...(lastMiddle < total - 1 ? ['later'] : []),
    total,
  ];
}

export function TablePager({ label, page, pageSize, total, onPageChange }) {
  if (!total) return null;
  const pages = Math.ceil(total / pageSize);
  return (
    <div className="kcq-table-foot kcq-table-pager">
      <span className="kcq-tnum" aria-live="polite">
        Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </span>
      {pages > 1 && (
        <nav aria-label={label}>
          <Pagination>
            <Pagination.Prev as="button" onClick={() => onPageChange(Math.max(1, page - 1))} disabled={page === 1}>
              <LuChevronLeft size={16} aria-hidden="true" />
            </Pagination.Prev>
            {pageNumbers(page, pages).map((number) => typeof number === 'number' ? (
              <Pagination.Item key={number} as="button" active={number === page}
                aria-current={number === page ? 'page' : undefined} onClick={() => onPageChange(number)}>
                {number}
              </Pagination.Item>
            ) : <Pagination.Ellipsis key={number} disabled />)}
            <Pagination.Next as="button" onClick={() => onPageChange(Math.min(pages, page + 1))} disabled={page === pages}>
              <LuChevronRight size={16} aria-hidden="true" />
            </Pagination.Next>
          </Pagination>
        </nav>
      )}
    </div>
  );
}
