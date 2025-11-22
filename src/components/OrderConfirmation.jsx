import React, { useState } from 'react';
import { ShoppingCart, MapPin, Phone, Package, AlertCircle, Check, Loader2 } from 'lucide-react';

export default function OrderConfirmation({ vendorOptions, onPlaceOrder, onCancel }) {
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [selectedItems, setSelectedItems] = useState({});
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  // Initialize selected items for a vendor
  const initializeVendorItems = (vendorId) => {
    const vendor = vendorOptions.find(v => v.vendorId === vendorId);
    if (!vendor) return;

    const items = {};
    vendor.products.forEach(product => {
      items[product.productId] = {
        selected: true,
        quantity: product.requestedQuantity || 1
      };
    });
    setSelectedItems(items);
  };

  const handleVendorSelect = (vendorId) => {
    setSelectedVendor(vendorId);
    initializeVendorItems(vendorId);
  };

  const handleItemToggle = (productId) => {
    setSelectedItems(prev => ({
      ...prev,
      [productId]: {
        ...prev[productId],
        selected: !prev[productId]?.selected
      }
    }));
  };

  const handleQuantityChange = (productId, newQuantity) => {
    setSelectedItems(prev => ({
      ...prev,
      [productId]: {
        ...prev[productId],
        quantity: Math.max(1, parseInt(newQuantity) || 1)
      }
    }));
  };

  const calculateTotal = () => {
    if (!selectedVendor) return { total: 0, savings: 0, items: 0 };

    const vendor = vendorOptions.find(v => v.vendorId === selectedVendor);
    if (!vendor) return { total: 0, savings: 0, items: 0 };

    let total = 0;
    let originalTotal = 0;
    let itemCount = 0;

    vendor.products.forEach(product => {
      const item = selectedItems[product.productId];
      if (item?.selected) {
        const quantity = item.quantity || 1;
        total += product.negotiatedPrice * quantity;
        originalTotal += product.originalPrice * quantity;
        itemCount++;
      }
    });

    return {
      total: total.toFixed(2),
      savings: (originalTotal - total).toFixed(2),
      items: itemCount
    };
  };

  const handlePlaceOrder = async () => {
    if (!selectedVendor) {
      alert('Please select a vendor first');
      return;
    }

    const vendor = vendorOptions.find(v => v.vendorId === selectedVendor);
    const orderItems = vendor.products
      .filter(p => selectedItems[p.productId]?.selected)
      .map(p => ({
        productId: p.productId,
        productName: p.productName,
        quantity: selectedItems[p.productId]?.quantity || 1,
        unit: p.unit,
        originalPrice: p.originalPrice,
        negotiatedPrice: p.negotiatedPrice
      }));

    if (orderItems.length === 0) {
      alert('Please select at least one item');
      return;
    }

    setIsPlacingOrder(true);

    const { total } = calculateTotal();
    const orderDetails = {
      vendorId: selectedVendor,
      items: orderItems,
      totalAmount: parseFloat(total),
      negotiatedPrices: orderItems.reduce((acc, item) => {
        acc[item.productId] = item.negotiatedPrice;
        return acc;
      }, {})
    };

    try {
      await onPlaceOrder(orderDetails);
      setOrderPlaced(true);
      setTimeout(() => {
        onCancel();
      }, 3000);
    } catch (error) {
      alert('Failed to place order. Please try again.');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  if (!vendorOptions || vendorOptions.length === 0) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <p className="text-red-700 font-medium">No vendors available</p>
        <p className="text-red-600 text-sm mt-1">Please try again later</p>
      </div>
    );
  }

  if (orderPlaced) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-8 text-center">
        <div className="bg-green-500 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
          <Check className="w-10 h-10 text-white" />
        </div>
        <h3 className="text-2xl font-bold text-green-800 mb-2">Order Placed Successfully! 🎉</h3>
        <p className="text-green-700">The vendor will confirm your order shortly.</p>
      </div>
    );
  }

  const { total, savings, items } = calculateTotal();
  const selectedVendorData = vendorOptions.find(v => v.vendorId === selectedVendor);

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <ShoppingCart className="w-6 h-6" />
          Select Your Vendor
        </h2>
        <p className="text-blue-100 mt-1">Choose from {vendorOptions.length} available vendors</p>
      </div>

      {/* Vendor Selection */}
      <div className="p-6 space-y-4 max-h-96 overflow-y-auto">
        {vendorOptions.map((vendor) => (
          <div
            key={vendor.vendorId}
            className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
              selectedVendor === vendor.vendorId
                ? 'border-blue-500 bg-blue-50 shadow-md'
                : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
            }`}
            onClick={() => handleVendorSelect(vendor.vendorId)}
          >
            {/* Vendor Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  {vendor.vendorName}
                  {selectedVendor === vendor.vendorId && (
                    <span className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full">Selected</span>
                  )}
                </h3>
                <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    {vendor.distance.toFixed(1)} km away
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-4 h-4" />
                    {vendor.phone}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">{vendor.address}</p>
              </div>
            </div>

            {/* Products */}
            <div className="space-y-2 mt-4">
              {vendor.products.map((product, idx) => {
                const isSelected = selectedItems[product.productId]?.selected;
                const quantity = selectedItems[product.productId]?.quantity || 1;
                const itemTotal = product.negotiatedPrice * quantity;
                const itemSavings = (product.originalPrice - product.negotiatedPrice) * quantity;

                return (
                  <div
                    key={product.productId}
                    className={`border rounded-lg p-3 ${
                      selectedVendor === vendor.vendorId && isSelected
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-gray-200 bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {selectedVendor === vendor.vendorId && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleItemToggle(product.productId)}
                          className="mt-1 w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                        />
                      )}
                      
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-semibold text-gray-800">{product.productName}</h4>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-gray-500 line-through text-sm">
                                ₹{product.originalPrice.toFixed(2)}
                              </span>
                              <span className="text-green-600 font-bold text-lg">
                                ₹{product.negotiatedPrice.toFixed(2)}
                              </span>
                              <span className="text-xs text-gray-600">per {product.unit}</span>
                            </div>
                            <p className="text-xs text-green-600 font-medium mt-1">
                              💰 {product.discountPercent}% OFF
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <Package className="w-4 h-4 text-gray-400" />
                            <span className="text-sm text-gray-600">
                              {product.availableStock} {product.stockUnit}
                            </span>
                          </div>
                        </div>

                        {product.expiryInfo && (
                          <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            ⏰ {product.expiryInfo}
                          </p>
                        )}

                        {selectedVendor === vendor.vendorId && isSelected && (
                          <div className="mt-3 flex items-center gap-3">
                            <label className="text-sm font-medium text-gray-700">Quantity:</label>
                            <input
                              type="number"
                              min="1"
                              max={product.availableStock}
                              value={quantity}
                              onChange={(e) => handleQuantityChange(product.productId, e.target.value)}
                              className="w-20 px-3 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-600">{product.unit}</span>
                            <span className="ml-auto text-sm font-semibold text-blue-600">
                              = ₹{itemTotal.toFixed(2)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Order Summary & Actions */}
      {selectedVendor && (
        <div className="border-t border-gray-200 bg-gray-50 p-6">
          <div className="bg-white rounded-lg p-4 border border-gray-200 mb-4">
            <h3 className="font-bold text-gray-800 mb-3">Order Summary</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Vendor:</span>
                <span className="font-semibold">{selectedVendorData?.vendorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Items selected:</span>
                <span className="font-semibold">{items}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>Total Savings:</span>
                <span className="font-semibold">₹{savings}</span>
              </div>
              <div className="flex justify-between text-lg font-bold text-gray-800 border-t pt-2">
                <span>Total Amount:</span>
                <span>₹{total}</span>
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onCancel}
              disabled={isPlacingOrder}
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-100 transition disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handlePlaceOrder}
              disabled={isPlacingOrder || items === 0}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isPlacingOrder ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Placing Order...
                </>
              ) : (
                <>
                  <ShoppingCart className="w-5 h-5" />
                  Place Order (₹{total})
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}