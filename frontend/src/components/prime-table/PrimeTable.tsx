import * as React from 'react';
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './../../../styles/SmsTemplateList.module.css';
import {
    ColumnDef,
    flexRender,
    getCoreRowModel,
    getSortedRowModel,
    useReactTable,
    SortingState,
    OnChangeFn,
    PaginationState,
} from '@tanstack/react-table';
import { Button } from 'react-bootstrap';

interface PrimeTableProps<TData, TValue> {
    columns: ColumnDef<TData, TValue>[];
    data: TData[];
    pageCount: number;
    pagination: PaginationState;
    onPaginationChange: OnChangeFn<PaginationState>;
    isLoading?: boolean;
    wrapperClassName?: string;
    rowStyling?: { type: 'custom'; getRowStyle?: (row: TData) => React.CSSProperties; getRowClassName?: (row: TData) => string };
}

export function PrimeTable<TData, TValue>({
    columns,
    data,
    pageCount,
    pagination,
    onPaginationChange,
    isLoading = false,
    wrapperClassName,
    rowStyling,
}: PrimeTableProps<TData, TValue>) {
    const [sorting, setSorting] = React.useState<SortingState>([]);
    const totalCount = data.length;

    const table = useReactTable({
        data,
        columns: columns.map((column) => ({
            ...column,
            enableSorting: column.enableSorting !== false,
        })),
        pageCount,
        state: {
            pagination,
            sorting,
        },
        onPaginationChange,
        onSortingChange: setSorting,
        manualPagination: true,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
    });

    return (
        <div className={`${styles.tablewrapper}${wrapperClassName ? ` ${wrapperClassName}` : ''}`}>
            <div className="pls-table-controls border-0 rounded-0">
                <div className="small text-muted">
                    Current Page: {table.getState().pagination.pageIndex + 1}
                    <span className={styles.paginationSeparator}>|</span>
                    Item Count: {totalCount}
                </div>
            </div>

            <div className="table-responsive">
                <table className={`table table-striped table-sm ${styles.table}`}>
                    <thead className="table-light">
                        {table.getHeaderGroups().map((headerGroup) => (
                            <tr key={headerGroup.id}>
                                {headerGroup.headers.map((header) => (
                                    <th
                                        key={header.id}
                                        className="fw-semibold user-select-none"
                                        onClick={header.column.getToggleSortingHandler()}
                                        tabIndex={header.column.getCanSort() ? 0 : undefined}
                                        aria-sort={header.column.getCanSort() ? header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : 'none' : undefined}
                                        onKeyDown={event => { if (header.column.getCanSort() && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); header.column.toggleSorting(); } }}
                                        style={{
                                            width: header.column.columnDef.size,
                                            minWidth: header.column.columnDef.minSize || '120px',
                                            maxWidth: header.column.columnDef.maxSize,
                                        }}
                                    >
                                        <div className="d-flex align-items-center justify-content-between">
                                            <span>
                                                {header.isPlaceholder
                                                    ? null
                                                    : flexRender(header.column.columnDef.header, header.getContext())}
                                            </span>
                                            <span className="ms-2">
                                                {{
                                                    asc: <ChevronUp size={16} />,
                                                    desc: <ChevronDown size={16} />,
                                                }[header.column.getIsSorted() as string] ?? null}
                                            </span>
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        ))}
                    </thead>
                    <tbody>
                        {isLoading ? (
                            <tr>
                                <td colSpan={columns.length} className="text-center py-4 text-muted">
                                    <div className="d-flex justify-content-center align-items-center">
                                        <div className="spinner-border spinner-border-sm text-primary me-2" role="status">
                                            <span className="visually-hidden">Loading...</span>
                                        </div>
                                        Loading...
                                    </div>
                                </td>
                            </tr>
                        ) : table.getRowModel().rows?.length ? (
                            table.getRowModel().rows.map((row) => (
                                <tr key={row.id} className={`align-middle ${rowStyling?.getRowClassName?.(row.original) || ''}`} style={rowStyling?.getRowStyle?.(row.original)}>
                                    {row.getVisibleCells().map((cell) => (
                                        <td key={cell.id}>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={columns.length} className={styles.noDataCell}>
                                    <div className={styles.noDataWrapper}>
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="48"
                                            height="48"
                                            fill="none"
                                            viewBox="0 0 48 48"
                                            className={styles.noDataIcon}
                                        >
                                            <circle
                                                cx="24"
                                                cy="24"
                                                r="22"
                                                fill="#F3F7FA"
                                                stroke="#D7E2E6"
                                                strokeWidth="2"
                                            />
                                            <path
                                                d="M24 16v8"
                                                stroke="#84868B"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                            />
                                            <circle cx="24" cy="32" r="1.5" fill="#84868B" />
                                        </svg>
                                        <div className={styles.noDataText}>No Data Available</div>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colSpan={columns.length}>
                                <div className="pls-pagination-bar border-0 p-0">
                                    <div className="small text-muted">
                                        <span>Current Page: {table.getState().pagination.pageIndex + 1}</span>
                                        <span className={styles.paginationSeparator}>|</span>
                                        <span>Item Count: {totalCount}</span>
                                    </div>
                                    <div className={styles.paginationContainer}>
                                        <Button
                                            aria-label="Previous page"
                                            title="Previous page"
                                            variant="outline-secondary"
                                            size="sm"
                                            onClick={() => table.previousPage()}
                                            disabled={!table.getCanPreviousPage()}
                                            className={styles.paginationBtn}
                                        >
                                            <ChevronLeft size={16} aria-label="Previous page" />
                                        </Button>
                                        <Button
                                            aria-label="Next page"
                                            title="Next page"
                                            variant="outline-secondary"
                                            size="sm"
                                            onClick={() => table.nextPage()}
                                            disabled={!table.getCanNextPage()}
                                            className={styles.paginationBtn}
                                        >
                                            <ChevronRight size={16} aria-label="Next page" />
                                        </Button>
                                    </div>
                                </div>
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
}
