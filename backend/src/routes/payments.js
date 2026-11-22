const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { query, withTransaction } = require('../db/db');
const { authenticateToken, optionalAuth } = require('../middleware/auth');

/**
 * 1. GET SUBSCRIPTION PLANS (STRICT SEPARATION: STUDENT VS TUTOR)
 * Never returns tutor plans to students; never returns student plans to tutors!
 */
router.get('/plans', optionalAuth, async (req, res) => {
  try {
    const userRole = String(req.user?.role || '').toLowerCase();
    const queryType = String(req.query.account_type || '').toLowerCase();

    // Determine target account type:
    // If authenticated as tutor -> tutor
    // If query explicitly requests tutor -> tutor
    // Otherwise -> student (default)
    let targetType = 'student';
    if (userRole === 'tutor' || queryType === 'tutor') {
      targetType = 'tutor';
    }

    // Query active plans from database
    const plans = await query(
      `SELECT id, id as plan_code, name, account_type, price_inr, duration_months, description, features, badge
       FROM subscription_plans
       WHERE account_type = ? AND is_active = 1
       ORDER BY price_inr ASC`,
      [targetType]
    );

    const formattedPlans = plans.map((p) => ({
      ...p,
      features: typeof p.features === 'string' ? JSON.parse(p.features) : (p.features || [])
    }));

    res.json({
      success: true,
      account_type: targetType,
      count: formattedPlans.length,
      plans: formattedPlans
    });
  } catch (err) {
    console.error('Get subscription plans error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching subscription plans.' });
  }
});

/**
 * 2. VALIDATE PROMO / REFERRAL CODE
 */
router.post('/validate-promo', optionalAuth, async (req, res) => {
  try {
    const { code, plan_id, account_type } = req.body;
    const cleanCode = String(code || '').trim().toUpperCase();

    if (!cleanCode) {
      return res.status(400).json({ valid: false, message: 'Please enter a referral or discount code.' });
    }

    const userId = req.user?.id || null;
    const userRole = String(req.user?.role || account_type || 'student').toLowerCase();
    const targetType = userRole === 'tutor' ? 'TUTOR' : 'STUDENT';

    // 1. Check if offer exists in referral_offers
    const offers = await query(
      `SELECT * FROM referral_offers 
       WHERE UPPER(code) = ? AND is_active = 1
       LIMIT 1`,
      [cleanCode]
    );

    if (offers.length === 0) {
      // Also check if this is a valid student personal referral code (CBxxxxx)
      const refUsers = await query(
        `SELECT id, name FROM users WHERE UPPER(referral_code) = ? LIMIT 1`,
        [cleanCode]
      );
      if (refUsers.length > 0) {
        if (userId && refUsers[0].id === userId) {
          return res.status(400).json({ valid: false, message: 'You cannot use your own personal referral code.' });
        }
        // Provide standard 10% student referral discount
        const [plan] = await query('SELECT * FROM subscription_plans WHERE id = ? LIMIT 1', [plan_id || 'STUDENT_PREMIUM_199']);
        const basePrice = plan ? Number(plan.price_inr) : 199.00;
        const discountAmt = Math.round((basePrice * 0.10) * 100) / 100;
        const finalPrice = Math.max(0, basePrice - discountAmt);

        return res.json({
          success: true,
          valid: true,
          code: cleanCode,
          offer_name: `Referral from ${refUsers[0].name}`,
          discount_type: 'PERCENTAGE',
          discount_value: 10,
          discount_amount: discountAmt,
          original_price: basePrice,
          final_price: finalPrice
        });
      }

      return res.status(404).json({ valid: false, message: `Promo code "${cleanCode}" is invalid or does not exist.` });
    }

    const offer = offers[0];

    // Check expiration
    const now = new Date();
    if (offer.starts_at && new Date(offer.starts_at) > now) {
      return res.status(400).json({ valid: false, message: `Offer "${cleanCode}" has not started yet.` });
    }
    if (offer.expires_at && new Date(offer.expires_at) < now) {
      return res.status(400).json({ valid: false, message: `Offer "${cleanCode}" has expired.` });
    }

    // Check applicable account type (STUDENT / TUTOR / BOTH)
    const appType = String(offer.applicable_account_type || 'BOTH').toUpperCase();
    if (appType !== 'BOTH' && appType !== targetType) {
      return res.status(400).json({
        valid: false,
        message: `This promo code is only eligible for ${appType.toLowerCase()} subscription plans.`
      });
    }

    // Check total redemptions
    if (offer.max_redemptions && offer.total_redeemed >= offer.max_redemptions) {
      return res.status(400).json({ valid: false, message: 'This promo offer has reached its maximum redemptions limit.' });
    }

    // Check per-user limit if user is logged in
    if (userId) {
      const [userUsage] = await query(
        'SELECT COUNT(*) as count FROM referral_redemptions WHERE offer_id = ? AND user_id = ?',
        [offer.id, userId]
      );
      if (userUsage && userUsage.count >= (offer.max_per_user || 1)) {
        return res.status(400).json({ valid: false, message: 'You have already redeemed this promotional offer.' });
      }
    }

    // Get plan details to compute exact discount
    let basePrice = 199.00;
    if (plan_id) {
      const [plan] = await query('SELECT * FROM subscription_plans WHERE id = ? LIMIT 1', [plan_id]);
      if (plan) basePrice = Number(plan.price_inr);
    }

    if (offer.min_payment_inr && basePrice < Number(offer.min_payment_inr)) {
      return res.status(400).json({
        valid: false,
        message: `Minimum plan amount to use this offer is ₹${Number(offer.min_payment_inr).toFixed(0)}.`
      });
    }

    let discountAmt = 0;
    if (offer.discount_type === 'PERCENTAGE') {
      discountAmt = Math.round(((basePrice * Number(offer.discount_value)) / 100) * 100) / 100;
    } else {
      discountAmt = Math.min(basePrice, Number(offer.discount_value));
    }
    const finalPrice = Math.max(0, Math.round((basePrice - discountAmt) * 100) / 100);

    res.json({
      success: true,
      valid: true,
      code: offer.code,
      offer_name: offer.name,
      discount_type: offer.discount_type,
      discount_value: Number(offer.discount_value),
      discount_amount: discountAmt,
      original_price: basePrice,
      final_price: finalPrice
    });
  } catch (err) {
    console.error('Validate promo error:', err);
    res.status(500).json({ valid: false, message: 'Unable to validate promo code.' });
  }
});

/**
 * 3. CREATE PAYMENT ORDER
 */
router.post('/create-order', authenticateToken, async (req, res) => {
  try {
    const { plan_id, plan_code, promo_code, referral_code } = req.body;
    const targetCode = String(plan_id || plan_code || '').trim();
    const effectivePromo = String(promo_code || referral_code || '').trim().toUpperCase();

    const [plan] = await query(
      `SELECT * FROM subscription_plans WHERE (id = ? OR name LIKE ?) AND is_active = 1 LIMIT 1`,
      [targetCode, `%${targetCode}%`]
    );

    if (!plan) {
      return res.status(404).json({ success: false, message: 'Selected subscription plan not found.' });
    }

    // Verify account role matches plan account type!
    const userRole = String(req.user.role || '').toLowerCase();
    if (userRole === 'student' && plan.account_type === 'tutor') {
      return res.status(403).json({ success: false, message: 'Students cannot subscribe to tutor plans.' });
    }
    if (userRole === 'tutor' && plan.account_type === 'student') {
      return res.status(403).json({ success: false, message: 'Tutors cannot subscribe to student plans.' });
    }

    let basePrice = Number(plan.price_inr);
    let discountAmount = 0;
    let appliedCode = null;

    if (effectivePromo) {
      const [offer] = await query('SELECT * FROM referral_offers WHERE UPPER(code) = ? AND is_active = 1 LIMIT 1', [effectivePromo]);
      if (offer) {
        if (offer.discount_type === 'PERCENTAGE') {
          discountAmount = Math.round(((basePrice * Number(offer.discount_value)) / 100) * 100) / 100;
        } else {
          discountAmount = Math.min(basePrice, Number(offer.discount_value));
        }
        appliedCode = offer.code;
      }
    }

    const finalPrice = Math.max(0, basePrice - discountAmount);
    const orderId = 'order_' + crypto.randomBytes(8).toString('hex');
    const amountInPaise = Math.round(finalPrice * 100);

    res.json({
      success: true,
      order_id: orderId,
      order: {
        id: orderId,
        amount: amountInPaise,
        currency: 'INR',
        plan_id: plan.id,
        plan_name: plan.name,
        account_type: plan.account_type,
        original_price: basePrice,
        discount_amount: discountAmount,
        final_price: finalPrice,
        promo_code: appliedCode,
        key: process.env.RAZORPAY_KEY_ID || 'rzp_test_cetbuddy_2026'
      }
    });
  } catch (err) {
    console.error('Create payment order error:', err);
    res.status(500).json({ success: false, message: 'Failed creating payment order.' });
  }
});

/**
 * 4. VERIFY PAYMENT & ACTIVATE SUBSCRIPTION
 */
router.post('/verify', authenticateToken, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      order_id,
      razorpay_payment_id,
      payment_id,
      razorpay_signature,
      plan_id,
      plan_code,
      promo_code,
      referral_code
    } = req.body;
    const effectiveOrderId = razorpay_order_id || order_id || null;
    const effectivePaymentId = razorpay_payment_id || payment_id || null;
    const effectivePromo = String(promo_code || referral_code || '').trim().toUpperCase();
    const userId = req.user.id;
    const userRole = String(req.user.role || '').toLowerCase();

    // Verify HMAC signature if Razorpay secret provided
    if (razorpay_signature && process.env.RAZORPAY_KEY_SECRET) {
      const expectedSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (expectedSig !== razorpay_signature) {
        return res.status(400).json({ success: false, message: 'Invalid payment signature.' });
      }
    }

    const targetCode = String(plan_id || plan_code || '').trim();
    let [plan] = await query(
      'SELECT * FROM subscription_plans WHERE id = ? OR name LIKE ? LIMIT 1',
      [targetCode, `%${targetCode}%`]
    );

    if (!plan) {
      // Fallback default according to role
      if (userRole === 'tutor') {
        [plan] = await query("SELECT * FROM subscription_plans WHERE account_type = 'tutor' LIMIT 1");
      } else {
        [plan] = await query("SELECT * FROM subscription_plans WHERE account_type = 'student' LIMIT 1");
      }
    }

    let basePrice = Number(plan?.price_inr || 199.00);
    let discountAmount = 0;
    let appliedCode = null;
    let matchedOfferId = null;

    if (effectivePromo) {
      const [offer] = await query('SELECT * FROM referral_offers WHERE UPPER(code) = ? AND is_active = 1 LIMIT 1', [effectivePromo]);
      if (offer) {
        matchedOfferId = offer.id;
        appliedCode = offer.code;
        if (offer.discount_type === 'PERCENTAGE') {
          discountAmount = Math.round(((basePrice * Number(offer.discount_value)) / 100) * 100) / 100;
        } else {
          discountAmount = Math.min(basePrice, Number(offer.discount_value));
        }
      }
    }

    const finalPaid = Math.max(0, basePrice - discountAmount);
    const durationMonths = parseInt(plan?.duration_months, 10) || 12;
    const paymentId = effectivePaymentId || 'pay_' + crypto.randomBytes(8).toString('hex');
    const accountType = plan?.account_type || (userRole === 'tutor' ? 'tutor' : 'student');

    await withTransaction(async (txQuery) => {
      // 1. Insert into subscriptions
      await txQuery(
        `INSERT INTO subscriptions (
          user_id, account_type, plan_code, amount_paid, discount_applied, referral_code,
          status, starts_at, expires_at, provider, provider_purchase_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'active', NOW(), DATE_ADD(NOW(), INTERVAL ? MONTH), 'razorpay', ?, NOW())`,
        [userId, accountType, plan?.id || 'PREMIUM_199', finalPaid, discountAmount, appliedCode, durationMonths, paymentId]
      );

      // 2. If tutor subscription, activate tutor profile
      if (accountType === 'tutor') {
        await txQuery(
          `UPDATE tutor_profiles 
           SET subscription_status = 'active', subscription_paid_at = NOW(), updated_at = NOW()
           WHERE user_id = ?`,
          [userId]
        );
      }

      // 3. If promo code used, record redemption & update offer metrics
      if (matchedOfferId) {
        await txQuery(
          `INSERT INTO referral_redemptions (
            offer_id, user_id, referral_code, order_id, original_amount, discount_amount, final_amount, account_type, redeemed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [matchedOfferId, userId, appliedCode, effectiveOrderId || paymentId, basePrice, discountAmount, finalPaid, accountType]
        );

        await txQuery(
          `UPDATE referral_offers 
           SET total_redeemed = total_redeemed + 1, total_discount_given = total_discount_given + ?
           WHERE id = ?`,
          [discountAmount, matchedOfferId]
        );
      }
    });

    res.json({
      success: true,
      message: `${accountType === 'tutor' ? 'Tutor' : 'Student'} subscription activated successfully!`,
      subscription: {
        plan_code: plan?.id,
        plan_name: plan?.name,
        account_type: accountType,
        status: 'active',
        amount_paid: finalPaid,
        discount_applied: discountAmount,
        duration_months: durationMonths,
        payment_id: paymentId
      }
    });
  } catch (err) {
    console.error('Verify payment error:', err);
    res.status(500).json({ success: false, message: 'Payment verification failed.' });
  }
});

/**
 * 5. GET MY SUBSCRIPTION STATUS
 */
router.get('/my-subscription', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = String(req.user.role || '').toLowerCase();

    const [sub] = await query(
      `SELECT s.*, sp.name as plan_name, sp.description as plan_description,
              DATEDIFF(s.expires_at, NOW()) as days_remaining
       FROM subscriptions s
       LEFT JOIN subscription_plans sp ON s.plan_code = sp.id
       WHERE s.user_id = ? AND s.status = 'active' AND (s.expires_at IS NULL OR s.expires_at > NOW())
       ORDER BY s.id DESC LIMIT 1`,
      [userId]
    );

    if (!sub) {
      return res.json({
        success: true,
        has_active_subscription: false,
        account_type: userRole === 'tutor' ? 'tutor' : 'student',
        subscription: null
      });
    }

    res.json({
      success: true,
      has_active_subscription: true,
      account_type: sub.account_type,
      subscription: {
        id: sub.id,
        plan_code: sub.plan_code,
        plan_name: sub.plan_name || (String(sub.plan_code || '').includes('PLUS') ? '12 Months Plan' : '3 Months Plan'),
        status: sub.status,
        amount_paid: Number(sub.amount_paid),
        starts_at: sub.starts_at,
        expires_at: sub.expires_at,
        days_remaining: Math.max(0, Number(sub.days_remaining || 0))
      }
    });
  } catch (err) {
    console.error('Get my subscription error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching subscription status.' });
  }
});

/**
 * 6. CENTRAL ACCESS CONTROL: CHECK FEATURE ACCESS RULE (FREE VS PREMIUM)
 */
router.get('/feature-access/:featureId', optionalAuth, async (req, res) => {
  try {
    const { featureId } = req.params;
    const userId = req.user?.id || null;
    const userRole = String(req.user?.role || 'student').toLowerCase();

    const [rule] = await query(
      'SELECT * FROM feature_access_rules WHERE id = ? LIMIT 1',
      [featureId]
    );

    // If no rule exists or is_premium is 0, allow free access!
    if (!rule || rule.is_premium === 0) {
      return res.json({
        success: true,
        allowed: true,
        is_premium: false,
        feature_name: rule?.feature_name || featureId
      });
    }

    // Feature is premium! Check user active subscription
    if (!userId) {
      return res.json({
        success: true,
        allowed: false,
        is_premium: true,
        feature_name: rule.feature_name,
        message: 'This is a premium feature. Please sign in and subscribe to unlock.'
      });
    }

    const [sub] = await query(
      `SELECT id, plan_code, expires_at FROM subscriptions
       WHERE user_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY id DESC LIMIT 1`,
      [userId]
    );

    if (sub) {
      return res.json({
        success: true,
        allowed: true,
        is_premium: true,
        feature_name: rule.feature_name,
        subscription_id: sub.id,
        expires_at: sub.expires_at
      });
    }

    return res.json({
      success: true,
      allowed: false,
      is_premium: true,
      feature_name: rule.feature_name,
      message: 'This is a premium feature. Unlock with CetBuddy Premium to continue.'
    });
  } catch (err) {
    console.error('Feature access check error:', err);
    res.status(500).json({ success: false, message: 'Failed checking feature access.' });
  }
});

/**
 * 7. GET PAYMENT & SUBSCRIPTION HISTORY
 */
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const history = await query(
      `SELECT s.*, sp.name as plan_name
       FROM subscriptions s
       LEFT JOIN subscription_plans sp ON s.plan_code = sp.id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, count: history.length, history });
  } catch (err) {
    console.error('Get payment history error:', err);
    res.status(500).json({ success: false, message: 'Failed fetching payment history.' });
  }
});

/**
 * 8. FREEMIUM ACCESS CONTROL (FIRST ITEM FREE RULE)
 * - First study material PDF: free
 * - First formula PDF: free
 * - First previous paper: free
 * - First test: free (per test category)
 * - First tutor profile view: free
 * Subsequent items require an active student subscription.
 */
router.post('/check-freemium', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { content_type, item_id, test_category } = req.body;

    if (!content_type || item_id === undefined || item_id === null) {
      return res.status(400).json({ success: false, message: 'content_type and item_id are required.' });
    }

    const cleanContentType = String(content_type).trim().toLowerCase();
    const cleanItemId = String(item_id).trim();
    const cleanCategory = test_category ? String(test_category).trim().toUpperCase() : null;

    const validTypes = ['study_material', 'formula', 'previous_paper', 'test', 'tutor_profile'];
    if (!validTypes.includes(cleanContentType)) {
      return res.status(400).json({ success: false, message: `Invalid content_type: ${cleanContentType}` });
    }

    // 1. Check if user has an active subscription
    const [sub] = await query(
      `SELECT id, plan_code, expires_at FROM subscriptions
       WHERE user_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY id DESC LIMIT 1`,
      [userId]
    );

    if (sub) {
      return res.json({
        success: true,
        allowed: true,
        is_subscriber: true,
        is_free_item: false,
        message: 'Unlimited access granted via active subscription.'
      });
    }

    // 2. User has no active subscription -> Check freemium tracking
    let rows;
    if (cleanCategory) {
      rows = await query(
        `SELECT item_id FROM user_free_access_usage
         WHERE user_id = ? AND content_type = ? AND test_category = ?
         LIMIT 1`,
        [userId, cleanContentType, cleanCategory]
      );
    } else {
      rows = await query(
        `SELECT item_id FROM user_free_access_usage
         WHERE user_id = ? AND content_type = ? AND test_category IS NULL
         LIMIT 1`,
        [userId, cleanContentType]
      );
    }

    if (rows.length === 0) {
      // First access! Record this item as the user's free item
      await query(
        `INSERT INTO user_free_access_usage (user_id, content_type, item_id, test_category)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE first_accessed_at = CURRENT_TIMESTAMP`,
        [userId, cleanContentType, cleanItemId, cleanCategory]
      );

      return res.json({
        success: true,
        allowed: true,
        is_subscriber: false,
        is_free_item: true,
        message: 'Free trial access granted for your first item.'
      });
    }

    // A free item has already been claimed for this type/category
    const claimedItemId = String(rows[0].item_id);
    if (claimedItemId === cleanItemId) {
      // Re-accessing their free item is allowed!
      return res.json({
        success: true,
        allowed: true,
        is_subscriber: false,
        is_free_item: true,
        message: 'Access granted to your claimed free item.'
      });
    }

    // Attempting to access a SECOND item without a subscription
    return res.json({
      success: true,
      allowed: false,
      is_subscriber: false,
      is_free_item: false,
      message: 'Free access limit reached. Please subscribe to unlock full access.'
    });
  } catch (err) {
    console.error('Check freemium access error:', err);
    res.status(500).json({ success: false, message: 'Failed checking access rights.' });
  }
});

module.exports = router;
