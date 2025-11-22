'use client'

import { useState, useEffect } from 'react'
import { useUser } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import DataTable from 'react-data-table-component'

export default function StockPage() {
  const { user } = useUser()
  const router = useRouter()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    fetchProducts()
  }, [user])

  const fetchProducts = async () => {
    if (!user?.id) return
    
    try {
      const response = await fetch(`/api/vendor/products?clerkId=${user.id}`)
      if (!response.ok) throw new Error('Failed to fetch products')
      const data = await response.json()
      setProducts(data.products)
    } catch (error) {
      console.error('Error fetching products:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (productId) => {
    if (!confirm('Are you sure you want to delete this product?')) return

    try {
      const response = await fetch(`/api/vendor/products/${productId}`, {
        method: 'DELETE',
      })
      if (!response.ok) throw new Error('Failed to delete product')
      
      setProducts(products.filter(p => p._id !== productId))
      alert('Product deleted successfully!')
    } catch (error) {
      console.error('Error deleting product:', error)
      alert('Failed to delete product')
    }
  }

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const isExpiringSoon = (date) => {
    const usedByDate = new Date(date)
    const today = new Date()
    const daysUntilExpiry = Math.floor((usedByDate - today) / (1000 * 60 * 60 * 24))
    return daysUntilExpiry <= 7 && daysUntilExpiry >= 0
  }

  const isExpired = (date) => {
    return new Date(date) < new Date()
  }

  const columns = [
    {
      name: 'Image',
      cell: (row) => (
        <img
          src={row.imageUrl || '/placeholder.png'}
          alt={row.name || 'Product'}
          className="w-16 h-16 object-cover rounded-lg my-2"
        />
      ),
      width: '100px',
    },
    {
      name: 'Product Name',
      selector: row => row.name || 'N/A',
      sortable: true,
      width: '200px',
      cell: (row) => (
        <div className="font-semibold text-gray-800">{row.name || 'N/A'}</div>
      ),
    },
    {
      name: 'Quantity',
      selector: row => row.totalQuantity || 0,
      sortable: true,
      width: '120px',
      cell: (row) => {
        const quantity = row.totalQuantity || 0
        return (
          <div className={`font-medium ${quantity < 10 ? 'text-red-600' : 'text-gray-700'}`}>
            {quantity} {row.totalUnit || 'units'}
          </div>
        )
      },
    },
    {
      name: 'Base Price',
      selector: row => row.basePricePerUnit || 0,
      sortable: true,
      width: '120px',
      cell: (row) => (
        <div className="text-gray-600">₹{(row.basePricePerUnit || 0).toFixed(2)}</div>
      ),
    },
    {
      name: 'Selling Price',
      selector: row => row.sellingPricePerUnit || 0,
      sortable: true,
      width: '120px',
      cell: (row) => (
        <div className="font-semibold text-green-600">₹{(row.sellingPricePerUnit || 0).toFixed(2)}</div>
      ),
    },
    {
      name: 'Profit Margin',
      sortable: true,
      width: '130px',
      cell: (row) => {
        const basePrice = row.basePricePerUnit || 0
        const sellingPrice = row.sellingPricePerUnit || 0
        const margin = basePrice > 0 ? ((sellingPrice - basePrice) / basePrice * 100).toFixed(1) : 0
        return (
          <div className="text-blue-600 font-medium">{margin}%</div>
        )
      },
    },
    {
      name: 'Best Before',
      selector: row => row.usedBy,
      sortable: true,
      width: '150px',
      cell: (row) => {
        if (!row.usedBy) return <div className="text-gray-400">N/A</div>
        
        const expired = isExpired(row.usedBy)
        const expiringSoon = isExpiringSoon(row.usedBy)
        
        return (
          <div className={`font-medium ${
            expired ? 'text-red-600 bg-red-50 px-2 py-1 rounded' :
            expiringSoon ? 'text-orange-600 bg-orange-50 px-2 py-1 rounded' :
            'text-gray-700'
          }`}>
            {formatDate(row.usedBy)}
            {expired && ' (Expired)'}
            {expiringSoon && !expired && ' (Soon)'}
          </div>
        )
      },
    },
    {
      name: 'Category',
      selector: row => row.category || 'N/A',
      sortable: true,
      width: '130px',
      cell: (row) => (
        <div className="text-gray-600">{row.category || 'N/A'}</div>
      ),
    },
    {
      name: 'Actions',
      width: '150px',
      cell: (row) => (
        <div className="flex gap-2">
          <button
            onClick={() => router.push(`/vendor/edit-item/${row._id}`)}
            className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
          >
            Edit
          </button>
          <button
            onClick={() => handleDelete(row._id)}
            className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-sm"
          >
            Delete
          </button>
        </div>
      ),
    },
  ]

  const customStyles = {
    headRow: {
      style: {
        backgroundColor: '#f3f4f6',
        borderBottomWidth: '2px',
        borderBottomColor: '#e5e7eb',
        fontWeight: '600',
      },
    },
    rows: {
      style: {
        minHeight: '72px',
        '&:hover': {
          backgroundColor: '#f9fafb',
        },
      },
    },
  }

  const filteredProducts = products.filter(product =>
    product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.category?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const lowStockCount = products.filter(p => (p.totalQuantity || 0) < 10).length
  const expiringSoonCount = products.filter(p => p.usedBy && isExpiringSoon(p.usedBy)).length
  const expiredCount = products.filter(p => p.usedBy && isExpired(p.usedBy)).length

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold mb-2">Stock Inventory</h1>
              <p className="text-gray-600">Manage your product inventory</p>
            </div>
            <div className="flex gap-4">
              <button
                onClick={() => router.push('/vendor/add-item')}
                className="px-6 py-3 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600 transition-colors"
              >
                + Add New Item
              </button>
              <button
                onClick={() => router.push('/vendor')}
                className="px-6 py-3 border-2 border-gray-300 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
              >
                ← Back
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="text-2xl font-bold text-blue-600">{products.length}</div>
              <div className="text-sm text-blue-800">Total Products</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="text-2xl font-bold text-red-600">{lowStockCount}</div>
              <div className="text-sm text-red-800">Low Stock Items</div>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <div className="text-2xl font-bold text-orange-600">{expiringSoonCount}</div>
              <div className="text-sm text-orange-800">Expiring Soon</div>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <div className="text-2xl font-bold text-gray-600">{expiredCount}</div>
              <div className="text-sm text-gray-800">Expired Items</div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <input
              type="text"
              placeholder="Search products by name or category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Data Table */}
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
              <p className="mt-4 text-gray-600">Loading products...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">📦</div>
              <h3 className="text-xl font-semibold mb-2">No products found</h3>
              <p className="text-gray-600 mb-6">Start by adding your first product</p>
              <button
                onClick={() => router.push('/vendor/add-item')}
                className="px-6 py-3 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
              >
                + Add First Product
              </button>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredProducts}
              pagination
              paginationPerPage={10}
              paginationRowsPerPageOptions={[10, 20, 30, 50]}
              customStyles={customStyles}
              highlightOnHover
              pointerOnHover
            />
          )}
        </div>
      </div>
    </div>
  )
}