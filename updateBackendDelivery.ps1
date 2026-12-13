$ErrorActionPreference = 'Stop'

Write-Host ">>> Updating Backend Product & Order Models for Delivery Fee Calculation <<<"

# 1. Update models/Product.js
$productModelPath = "D:\project\Clothing Shop\Clothing Shop BE\models\Product.js"
if (Test-Path $productModelPath) {
    $content = [System.IO.File]::ReadAllText($productModelPath)
    if (-not $content.Contains("deliveryFee:")) {
        $target = "    sizeChart: {`r`n      type: mongoose.Schema.Types.Mixed,`r`n      default: null`r`n    }"
        $replacement = "    sizeChart: {`r`n      type: mongoose.Schema.Types.Mixed,`r`n      default: null`r`n    },`r`n    weight: {`r`n      type: Number,`r`n      default: 0,`r`n      min: [0, 'Weight must be non-negative']`r`n    },`r`n    length: {`r`n      type: Number,`r`n      default: 0,`r`n      min: [0, 'Length must be non-negative']`r`n    },`r`n    width: {`r`n      type: Number,`r`n      default: 0,`r`n      min: [0, 'Width must be non-negative']`r`n    },`r`n    height: {`r`n      type: Number,`r`n      default: 0,`r`n      min: [0, 'Height must be non-negative']`r`n    },`r`n    deliveryFee: {`r`n      type: Number,`r`n      default: 6,`r`n      min: [0, 'Delivery fee must be non-negative']`r`n    }"
        
        if ($content.Contains($target)) {
            $content = $content.Replace($target, $replacement)
        } else {
            # Try unix newlines
            $targetUnix = "    sizeChart: {`n      type: mongoose.Schema.Types.Mixed,`n      default: null`n    }"
            $replacementUnix = "    sizeChart: {`n      type: mongoose.Schema.Types.Mixed,`n      default: null`n    },`n    weight: {`n      type: Number,`n      default: 0,`n      min: [0, 'Weight must be non-negative']`n    },`n    length: {`n      type: Number,`n      default: 0,`n      min: [0, 'Length must be non-negative']`n    },`n    width: {`n      type: Number,`n      default: 0,`n      min: [0, 'Width must be non-negative']`n    },`n    height: {`n      type: Number,`n      default: 0,`n      min: [0, 'Height must be non-negative']`n    },`n    deliveryFee: {`n      type: Number,`n      default: 6,`n      min: [0, 'Delivery fee must be non-negative']`n    }"
            $content = $content.Replace($targetUnix, $replacementUnix)
        }

        # Also add deliveryFee auto calculation in pre-save hook
        $hookTarget = "this.stockQuantity > 0;`r`n  }"
        $hookReplacement = "this.stockQuantity > 0;`r`n  }`r`n`r`n  // Auto-calculate delivery fee based on weight (<= 3kg is 6 MYR, > 3kg is 6 MYR + 1 MYR per extra 1kg)`r`n  const effectiveWeight = Math.max(0, Number(this.weight) || 0);`r`n  if (effectiveWeight <= 3) {`r`n    this.deliveryFee = 6;`r`n  } else {`r`n    const extraKg = Math.ceil(effectiveWeight - 3);`r`n    this.deliveryFee = 6 + extraKg * 1;`r`n  }"
        if ($content.Contains($hookTarget)) {
            $content = $content.Replace($hookTarget, $hookReplacement)
        } else {
            $hookTargetUnix = "this.stockQuantity > 0;`n  }"
            $hookReplacementUnix = "this.stockQuantity > 0;`n  }`n`n  // Auto-calculate delivery fee based on weight (<= 3kg is 6 MYR, > 3kg is 6 MYR + 1 MYR per extra 1kg)`n  const effectiveWeight = Math.max(0, Number(this.weight) || 0);`n  if (effectiveWeight <= 3) {`n    this.deliveryFee = 6;`n  } else {`n    const extraKg = Math.ceil(effectiveWeight - 3);`n    this.deliveryFee = 6 + extraKg * 1;`n  }"
            $content = $content.Replace($hookTargetUnix, $hookReplacementUnix)
        }

        [System.IO.File]::WriteAllText($productModelPath, $content)
        Write-Host "✔ Successfully updated Product.js model"
    } else {
        Write-Host "ℹ Product.js already has deliveryFee"
    }
} else {
    Write-Host "⚠ Product.js not found at $productModelPath"
}

# 2. Update controllers/productController.js
$productCtrlPath = "D:\project\Clothing Shop\Clothing Shop BE\controllers\productController.js"
if (Test-Path $productCtrlPath) {
    $content = [System.IO.File]::ReadAllText($productCtrlPath)
    if (-not $content.Contains("weight,")) {
        # Update createProduct destructuring
        $content = $content.Replace("isFeatured,`r`n      sizeChart`r`n    } = req.body;", "isFeatured,`r`n      sizeChart,`r`n      weight,`r`n      length,`r`n      width,`r`n      height,`r`n      deliveryFee`r`n    } = req.body;")
        $content = $content.Replace("isFeatured,`n      sizeChart`n    } = req.body;", "isFeatured,`n      sizeChart,`n      weight,`n      length,`n      width,`n      height,`n      deliveryFee`n    } = req.body;")

        # Update new Product creation
        $content = $content.Replace("sizeChart: sizeChart || null`r`n    });", "sizeChart: sizeChart || null,`r`n      weight: weight !== undefined && weight !== null && weight !== '' ? Math.max(0, Number(weight)) : 0,`r`n      length: length !== undefined && length !== null && length !== '' ? Math.max(0, Number(length)) : 0,`r`n      width: width !== undefined && width !== null && width !== '' ? Math.max(0, Number(width)) : 0,`r`n      height: height !== undefined && height !== null && height !== '' ? Math.max(0, Number(height)) : 0,`r`n      deliveryFee: deliveryFee !== undefined && deliveryFee !== null && deliveryFee !== '' ? Math.max(0, Number(deliveryFee)) : undefined`r`n    });")
        $content = $content.Replace("sizeChart: sizeChart || null`n    });", "sizeChart: sizeChart || null,`n      weight: weight !== undefined && weight !== null && weight !== '' ? Math.max(0, Number(weight)) : 0,`n      length: length !== undefined && length !== null && length !== '' ? Math.max(0, Number(length)) : 0,`n      width: width !== undefined && width !== null && width !== '' ? Math.max(0, Number(width)) : 0,`n      height: height !== undefined && height !== null && height !== '' ? Math.max(0, Number(height)) : 0,`n      deliveryFee: deliveryFee !== undefined && deliveryFee !== null && deliveryFee !== '' ? Math.max(0, Number(deliveryFee)) : undefined`n    });")

        # Update updateProduct
        $updateTarget = "if (req.body.gender) {`r`n      req.body.gender = normalizeGender(req.body.gender);`r`n    }"
        $updateReplacement = "if (req.body.gender) {`r`n      req.body.gender = normalizeGender(req.body.gender);`r`n    }`r`n    if (updateData.weight !== undefined) {`r`n      updateData.weight = Math.max(0, Number(updateData.weight) || 0);`r`n      if (updateData.weight <= 3) {`r`n        updateData.deliveryFee = 6;`r`n      } else {`r`n        const extraKg = Math.ceil(updateData.weight - 3);`r`n        updateData.deliveryFee = 6 + extraKg * 1;`r`n      }`r`n    }`r`n    if (updateData.length !== undefined) updateData.length = Math.max(0, Number(updateData.length) || 0);`r`n    if (updateData.width !== undefined) updateData.width = Math.max(0, Number(updateData.width) || 0);`r`n    if (updateData.height !== undefined) updateData.height = Math.max(0, Number(updateData.height) || 0);"
        
        if ($content.Contains($updateTarget)) {
            $content = $content.Replace($updateTarget, $updateReplacement)
        } else {
            $updateTargetUnix = "if (req.body.gender) {`n      req.body.gender = normalizeGender(req.body.gender);`n    }"
            $updateReplacementUnix = "if (req.body.gender) {`n      req.body.gender = normalizeGender(req.body.gender);`n    }`n    if (updateData.weight !== undefined) {`n      updateData.weight = Math.max(0, Number(updateData.weight) || 0);`n      if (updateData.weight <= 3) {`n        updateData.deliveryFee = 6;`n      } else {`n        const extraKg = Math.ceil(updateData.weight - 3);`n        updateData.deliveryFee = 6 + extraKg * 1;`n      }`n    }`n    if (updateData.length !== undefined) updateData.length = Math.max(0, Number(updateData.length) || 0);`n    if (updateData.width !== undefined) updateData.width = Math.max(0, Number(updateData.width) || 0);`n    if (updateData.height !== undefined) updateData.height = Math.max(0, Number(updateData.height) || 0);"
            $content = $content.Replace($updateTargetUnix, $updateReplacementUnix)
        }

        [System.IO.File]::WriteAllText($productCtrlPath, $content)
        Write-Host "✔ Successfully updated productController.js"
    } else {
        Write-Host "ℹ productController.js already has weight handling"
    }
}

# 3. Update controllers/orderController.js
$orderCtrlPath = "D:\project\Clothing Shop\Clothing Shop BE\controllers\orderController.js"
if (Test-Path $orderCtrlPath) {
    $content = [System.IO.File]::ReadAllText($orderCtrlPath)
    if (-not $content.Contains("totalOrderWeightKg")) {
        $oldShipping = "    // 6. Calculate Shipping Fee`r`n    let shippingFee = 0;`r`n    let serviceName = 'Pos Laju Domestic Standard';`r`n    let serviceCode = selectedShippingService || 'POS_LAJU_DOM';`r`n`r`n    if (serviceCode === 'POS_LAJU_NEXTDAY') {`r`n      shippingFee = 12.00;`r`n      serviceName = 'Pos Laju Priority Next-Day Express';`r`n    } else {`r`n      // Standard Domestic: Free if subtotal >= 150 MYR, else 8.50 MYR`r`n      shippingFee = calculatedSubtotal >= 150 ? 0.00 : 8.50;`r`n      serviceName = 'Pos Laju Domestic Standard';`r`n    }"
        $newShipping = "    // 6. Calculate Shipping Fee based on total order weight (<= 3kg = 6 MYR, > 3kg = 6 + extra kg * 1 MYR)`r`n    let totalOrderWeightKg = 0;`r`n    for (const item of verifiedItems) {`r`n      const prod = productsToUpdate.find(p => p._id.toString() === item.productId.toString());`r`n      const prodWeight = (prod && Number(prod.weight) > 0) ? Number(prod.weight) : 0.8;`r`n      totalOrderWeightKg += prodWeight * item.quantity;`r`n    }`r`n`r`n    let calculatedDeliveryFee = 6.00;`r`n    if (totalOrderWeightKg > 3) {`r`n      const extraKg = Math.ceil(totalOrderWeightKg - 3);`r`n      calculatedDeliveryFee = 6.00 + extraKg * 1.00;`r`n    }`r`n`r`n    let shippingFee = calculatedDeliveryFee;`r`n    let serviceName = 'Pos Laju Domestic Standard';`r`n    let serviceCode = selectedShippingService || 'POS_LAJU_DOM';`r`n`r`n    if (serviceCode === 'POS_LAJU_NEXTDAY') {`r`n      shippingFee = Number((calculatedDeliveryFee + 5.00).toFixed(2));`r`n      serviceName = 'Pos Laju Priority Next-Day Express';`r`n    } else {`r`n      shippingFee = Number(calculatedDeliveryFee.toFixed(2));`r`n      serviceName = 'Pos Laju Domestic Standard';`r`n    }"

        if ($content.Contains($oldShipping)) {
            $content = $content.Replace($oldShipping, $newShipping)
        } else {
            $oldShippingUnix = "    // 6. Calculate Shipping Fee`n    let shippingFee = 0;`n    let serviceName = 'Pos Laju Domestic Standard';`n    let serviceCode = selectedShippingService || 'POS_LAJU_DOM';`n`n    if (serviceCode === 'POS_LAJU_NEXTDAY') {`n      shippingFee = 12.00;`n      serviceName = 'Pos Laju Priority Next-Day Express';`n    } else {`n      // Standard Domestic: Free if subtotal >= 150 MYR, else 8.50 MYR`n      shippingFee = calculatedSubtotal >= 150 ? 0.00 : 8.50;`n      serviceName = 'Pos Laju Domestic Standard';`n    }"
            $newShippingUnix = "    // 6. Calculate Shipping Fee based on total order weight (<= 3kg = 6 MYR, > 3kg = 6 + extra kg * 1 MYR)`n    let totalOrderWeightKg = 0;`n    for (const item of verifiedItems) {`n      const prod = productsToUpdate.find(p => p._id.toString() === item.productId.toString());`n      const prodWeight = (prod && Number(prod.weight) > 0) ? Number(prod.weight) : 0.8;`n      totalOrderWeightKg += prodWeight * item.quantity;`n    }`n`n    let calculatedDeliveryFee = 6.00;`n    if (totalOrderWeightKg > 3) {`n      const extraKg = Math.ceil(totalOrderWeightKg - 3);`n      calculatedDeliveryFee = 6.00 + extraKg * 1.00;`n    }`n`n    let shippingFee = calculatedDeliveryFee;`n    let serviceName = 'Pos Laju Domestic Standard';`n    let serviceCode = selectedShippingService || 'POS_LAJU_DOM';`n`n    if (serviceCode === 'POS_LAJU_NEXTDAY') {`n      shippingFee = Number((calculatedDeliveryFee + 5.00).toFixed(2));`n      serviceName = 'Pos Laju Priority Next-Day Express';`n    } else {`n      shippingFee = Number(calculatedDeliveryFee.toFixed(2));`n      serviceName = 'Pos Laju Domestic Standard';`n    }"
            $content = $content.Replace($oldShippingUnix, $newShippingUnix)
        }

        [System.IO.File]::WriteAllText($orderCtrlPath, $content)
        Write-Host "✔ Successfully updated orderController.js"
    } else {
        Write-Host "ℹ orderController.js already has totalOrderWeightKg"
    }
}

Write-Host ">>> Done! <<<"
