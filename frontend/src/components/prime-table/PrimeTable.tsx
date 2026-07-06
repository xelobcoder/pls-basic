import * as React from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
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
}

export function PrimeTable<TData, TValue>({
    columns,
    data,
    pageCount,
    pagination,
    onPaginationChange,
    isLoading = false,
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
        <div className={styles.tablewrapper}>
            <div className="mx-3 my-2 d-flex justify-content-between flex-wrap gap-2 align-items-center">
                <div className="small text-muted">
                    Current Page: {table.getState().pagination.pageIndex + 1}
                    <span className={styles.paginationSeparator}>|</span>
                    Item Count: {totalCount}
                </div>
            </div>

            <div style={{ overflowX: 'auto', maxWidth: '100%', fontFamily: 'Candara, Calibri, Segoe UI, sans-serif' }}>
                <table className={`table table-striped table-sm ${styles.table}`}>
                    <thead className="table-light">
                        {table.getHeaderGroups().map((headerGroup) => (
                            <tr key={headerGroup.id}>
                                {headerGroup.headers.map((header) => (
                                    <th
                                        key={header.id}
                                        className="fw-semibold px-3 py-3 text-dark cursor-pointer user-select-none"
                                        onClick={header.column.getToggleSortingHandler()}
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
                                <tr key={row.id} className="align-middle">
                                    {row.getVisibleCells().map((cell) => (
                                        <td key={cell.id} className="px-3 py-3">
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={100} className={styles.noDataCell}>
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
                            <td colSpan={2} className="text-secondary-emphasis">
                                <span>Current Page: {table.getState().pagination.pageIndex + 1}</span>
                                <span className={styles.paginationSeparator}>|</span>
                                <span>Item Count: {totalCount}</span>
                            </td>
                            <td colSpan={Math.max(columns.length - 1, 1)}>
                                <div className={styles.paginationContainer}>
                                    <Button
                                        variant="outline-secondary"
                                        size="sm"
                                        onClick={() => table.previousPage()}
                                        disabled={!table.getCanPreviousPage()}
                                        className={styles.paginationBtn}
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline-secondary"
                                        size="sm"
                                        onClick={() => table.nextPage()}
                                        disabled={!table.getCanNextPage()}
                                        className={styles.paginationBtn}
                                    >
                                        Next
                                    </Button>
                                </div>
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
}
