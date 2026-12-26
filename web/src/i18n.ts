import { brand } from './brand';

// English text is the key. Add an Arabic line for every new text
const arabic: Record<string, string> = {
  'Sign in': 'تسجيل الدخول',
  'Sign out': 'تسجيل الخروج',
  'Create account': 'إنشاء حساب',
  'Forgot password': 'نسيت كلمة المرور',
  Email: 'البريد الإلكتروني',
  Password: 'كلمة المرور',
  'Password (8+ characters)': 'كلمة المرور (8 أحرف على الأقل)',
  '2FA code': 'رمز التحقق',
  '2FA code (only if turned on)': 'رمز التحقق (إن كان مفعّلًا)',
  'Type your email first': 'اكتب بريدك الإلكتروني أولًا',
  'Check your email to finish creating your account.': 'تفقّد بريدك الإلكتروني لإكمال إنشاء حسابك.',
  'If that account exists, we sent a link to it.': 'إن كان الحساب موجودًا، فقد أرسلنا إليه رابطًا.',
  'Your session ended. Sign in again.': 'انتهت جلستك. سجّل الدخول من جديد.',
  'Page not found': 'الصفحة غير موجودة',
  'Go to the home page': 'العودة إلى الصفحة الرئيسية',
  'Loading...': 'جارٍ التحميل...',
  'Account settings': 'إعدادات الحساب',
  ADMIN: 'مدير',
  STAFF: 'موظف',
  CUSTOMER: 'زبون',
  Items: 'المنتجات',
  Name: 'الاسم',
  Price: 'السعر',
  'Add item': 'إضافة منتج',
  Save: 'حفظ',
  Edit: 'تعديل',
  Delete: 'حذف',
  'Delete?': 'تأكيد الحذف؟',
  Picture: 'الصورة',
  'Remove picture': 'إزالة الصورة',
  'This picture cannot be read. Use a JPEG, PNG or WebP file.': 'تعذّرت قراءة الصورة. استخدم ملف JPEG أو PNG أو WebP.',
  Orders: 'الطلبات',
  Item: 'المنتج',
  'Choose an item': 'اختر منتجًا',
  Quantity: 'الكمية',
  'Your name': 'اسمك',
  'Phone number': 'رقم الهاتف',
  'Delivery address': 'عنوان التوصيل',
  'Note (optional)': 'ملاحظة (اختياري)',
  Payment: 'طريقة الدفع',
  'Cash on delivery': 'الدفع نقدًا عند الاستلام',
  'Money transfer': 'تحويل مالي',
  'Transfer number (if already sent)': 'رقم التحويل (إن كنت قد أرسلته)',
  'Place order': 'إرسال الطلب',
  'Order received': 'استلمنا طلبك',
  'No orders yet.': 'لا توجد طلبات بعد.',
  NEW: 'جديد',
  PAID: 'مدفوع',
  CANCELLED: 'ملغى',
  'Mark paid': 'تم الدفع',
  'Cancel order': 'إلغاء الطلب',
  Cancel: 'إلغاء',
  'Cancel this order?': 'هل تريد إلغاء هذا الطلب؟',
  Previous: 'السابق',
  Next: 'التالي',
  Users: 'المستخدمون',
  '(you)': '(أنت)',
  Role: 'الدور',
  Enable: 'تفعيل',
  Disable: 'تعطيل',
  'Change password': 'تغيير كلمة المرور',
  'Current password': 'كلمة المرور الحالية',
  'New password (8+ characters)': 'كلمة المرور الجديدة (8 أحرف على الأقل)',
  'Password changed': 'تم تغيير كلمة المرور',
  'Password changed.': 'تم تغيير كلمة المرور.',
  'Two-factor login': 'التحقق بخطوتين',
  'Your password': 'كلمة المرور',
  'Get a key': 'الحصول على مفتاح',
  'Add this key to your authenticator app (time-based):': 'أضف هذا المفتاح إلى تطبيق المصادقة (حسب الوقت):',
  '6-digit code': 'رمز من 6 أرقام',
  'Turn on': 'تفعيل',
  'Two-factor login is on. Save these backup codes now; each works once:':
    'تم تفعيل التحقق بخطوتين. احفظ الرموز الاحتياطية الآن، كل رمز يُستخدم مرة واحدة:',
  'Change email': 'تغيير البريد الإلكتروني',
  'New email': 'البريد الإلكتروني الجديد',
  'Check the new address to finish the change.': 'تفقّد البريد الجديد لإتمام التغيير.',
  'Your data': 'بياناتك',
  'Download my data': 'تنزيل بياناتي',
  'Delete my account': 'حذف حسابي',
  'Delete your account permanently?': 'هل تريد حذف حسابك نهائيًا؟',
  'Confirm your email': 'أكّد بريدك الإلكتروني',
  Confirm: 'تأكيد',
  'Email confirmed.': 'تم تأكيد البريد.',
  'Choose a new password': 'اختر كلمة مرور جديدة',
  'Save password': 'حفظ كلمة المرور',
  'Confirm your new email': 'أكّد بريدك الجديد',
  'Email changed.': 'تم تغيير البريد.',
  'You can sign in.': 'يمكنك تسجيل الدخول.',
  'Back to sign in': 'العودة إلى تسجيل الدخول',
  'Contact us': 'تواصل معنا',
  Message: 'الرسالة',
  Send: 'إرسال',
  'Thank you. We got your message.': 'شكرًا لك. وصلتنا رسالتك.',
  Messages: 'الرسائل',
  'No messages yet.': 'لا توجد رسائل بعد.',
  'Delete this message?': 'هل تريد حذف هذه الرسالة؟',
  // Messages that come from the server
  'Incorrect email or password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  'Enter a new 6-digit code from your authenticator app': 'أدخل رمزًا جديدًا من تطبيق المصادقة',
  'Confirm your email first. We sent you a new link.': 'أكّد بريدك أولًا. أرسلنا لك رابطًا جديدًا.',
  'Current password is incorrect': 'كلمة المرور الحالية غير صحيحة',
  'Password is incorrect': 'كلمة المرور غير صحيحة',
  'This link is invalid or has expired': 'الرابط غير صالح أو انتهت صلاحيته',
  'Enter a valid phone number': 'أدخل رقم هاتف صحيحًا',
  'Only a new order can be cancelled': 'يمكن إلغاء الطلب الجديد فقط',
  'Server is not reachable. Check your connection and try again.':
    'تعذّر الوصول إلى الخادم. تحقق من اتصالك وحاول مجددًا.',
  'Server is not reachable': 'تعذّر الوصول إلى الخادم',
  'ThrottlerException: Too Many Requests': 'محاولات كثيرة. انتظر دقيقة ثم حاول مجددًا.',
};

function saved() {
  try {
    return localStorage.getItem('language') ?? navigator.language;
  } catch {
    // Storage can be blocked, and tests run without a browser
    return 'en';
  }
}

export const language: 'en' | 'ar' = saved().startsWith('ar') ? 'ar' : 'en';

export const t = (text: string) => (language === 'ar' ? (arabic[text] ?? text) : text);

export function switchLanguage() {
  try {
    localStorage.setItem('language', language === 'ar' ? 'en' : 'ar');
  } catch {
    return;
  }
  location.reload();
}

export const money = (cents: number) =>
  // Latin digits in both languages, so prices and order numbers look alike
  new Intl.NumberFormat(language === 'ar' ? 'ar-u-nu-latn' : 'en', {
    style: 'currency',
    currency: brand.currency,
  }).format(cents / 100);
