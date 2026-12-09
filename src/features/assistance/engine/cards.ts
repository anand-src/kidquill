import type { LessonId } from '../../../data/lesson-index'

type Trilingual = readonly [english: string, hinglish: string, hindi: string]
interface Card {
  lesson: LessonId
  objective: string
  concept: string
  principle: Trilingual
  distinction: Trilingual
  hints: readonly [Trilingual, Trilingual, Trilingual]
}

// Each hint ladder is authored against one exact published question.
export const cards: Readonly<Partial<Record<string, Card>>> = {
  'c-operators-equal': {
    lesson: 'operators-booleans', objective: 'compare', concept: 'equality',
    principle: ['Use == to test whether two values are equal.', 'Do values equal hain ya nahi, yeh check karne ke liye == use karo.', 'दो मान बराबर हैं या नहीं, यह जाँचने के लिए == का उपयोग करें।'],
    distinction: ['A comparison checks a relationship. Assignment stores a new value.', 'Comparison relation check karta hai. Assignment nayi value store karta hai.', 'तुलना संबंध जाँचती है। असाइनमेंट नया मान संग्रहीत करता है।'],
    hints: [
      ['Think about comparison, not storage.', 'Storage nahi, comparison ke baare mein socho.', 'संग्रहण नहीं, तुलना के बारे में सोचें।'],
      ['Ask whether the operation changes either variable.', 'Dekho kya operation kisi variable ki value badalta hai.', 'देखें कि क्या यह संक्रिया किसी चर का मान बदलती है।'],
      ['Look for a test that succeeds when the values match, rather than when one is larger or smaller.', 'Aisa test dhoondo jo values match hone par succeed kare, na ki jab ek value badi ya chhoti ho.', 'ऐसी जाँच खोजें जो मान मेल खाने पर सफल हो, न कि तब जब एक मान बड़ा या छोटा हो।'],
    ],
  },
  'c-operators-div': {
    lesson: 'conversions-constants', objective: 'cast-first', concept: 'division',
    principle: ['When both operands are integers, division drops the fractional part toward zero.', 'Dono operands int hon to division fractional part hata deta hai; result zero ki taraf truncate hota hai.', 'जब दोनों ऑपरेंड पूर्णांक हों, तो भाग शून्य की ओर भिन्नात्मक भाग हटा देता है।'],
    distinction: ['Changing the type after the division cannot restore a discarded fraction.', 'Division ke baad type badalne se hata hua fraction wapas nahi aata.', 'भाग के बाद प्रकार बदलने से हटाया गया भिन्नात्मक भाग वापस नहीं आता।'],
    hints: [
      ['Start by identifying the operands’ types.', 'Pehle operands ke types pehchano.', 'पहले ऑपरेंड के प्रकार पहचानें।'],
      ['Decide whether the division uses integer or floating-point arithmetic.', 'Decide karo division integer arithmetic use karega ya floating-point.', 'तय करें कि भाग पूर्णांक अंकगणित का उपयोग करेगा या फ़्लोटिंग-पॉइंट का।'],
      ['Work out the whole quotient before considering what printf prints.', 'printf kya print karega dekhne se pehle whole quotient nikalo.', 'printf क्या छापेगा, यह देखने से पहले पूरा भागफल निकालें।'],
    ],
  },
  'c-arrays-index': {
    lesson: 'arrays', objective: 'bounds', concept: 'bounds',
    principle: ['The first array element is at index 0. Index 1 names the second element.', 'Array ka pehla element index 0 par hai. Index 1 doosra element select karta hai.', 'सरणी का पहला अवयव इंडेक्स 0 पर है। इंडेक्स 1 दूसरा अवयव चुनता है।'],
    distinction: ['Use the index to find a position, then read the value stored there.', 'Index se position dhoondo, phir us position par stored value padho.', 'इंडेक्स से स्थान खोजें, फिर वहाँ संग्रहीत मान पढ़ें।'],
    hints: [
      ['Focus on the index inside the brackets.', 'Brackets ke andar wale index par dhyan do.', 'कोष्ठक के अंदर लिखे इंडेक्स पर ध्यान दें।'],
      ['Start counting at zero, rather than one.', 'Counting ek ke bajay zero se shuru karo.', 'गिनती एक के बजाय शून्य से शुरू करें।'],
      ['Label the entries from left to right, then read the entry with the requested label.', 'Left se right tak entries ko label do, phir maange gaye label ki entry padho.', 'प्रविष्टियों को बाएँ से दाएँ नाम दें, फिर पूछे गए नाम वाली प्रविष्टि पढ़ें।'],
    ],
  },
  'c-loops-practice-inclusive': {
    lesson: 'loops', objective: 'trace', concept: 'loop',
    principle: ['Check the loop condition before each pass through the body.', 'Body ke har pass se pehle loop condition check karo.', 'हर बार लूप बॉडी चलाने से पहले लूप की शर्त जाँचें।'],
    distinction: ['A boundary that allows equality can include a value that a strict comparison excludes.', 'Equality allow karne wali boundary ek aisi value include kar sakti hai jo strict comparison exclude karta hai.', 'समानता की अनुमति देने वाली सीमा ऐसा मान शामिल कर सकती है जिसे सख्त तुलना बाहर रखती है।'],
    hints: [
      ['Focus on the loop condition.', 'Loop condition par dhyan do.', 'लूप की शर्त पर ध्यान दें।'],
      ['Write down the counter before each check, starting with its initial value.', 'Initial value se shuru karke har check se pehle counter likho.', 'प्रारंभिक मान से शुरू करके हर जाँच से पहले काउंटर लिखें।'],
      ['When the counter reaches the boundary, check whether the comparison still allows another pass.', 'Counter boundary par aaye to dekho comparison ek aur pass allow karta hai ya nahi.', 'जब काउंटर सीमा पर पहुँचे, तो देखें कि तुलना एक और चक्र की अनुमति देती है या नहीं।'],
    ],
  },
  'c-pointers-address': {
    lesson: 'pointers', objective: 'address', concept: 'address',
    principle: ['Unary & takes the address of an object. An int * can hold the address of an int.', 'Unary & object ka address leta hai. int * kisi int ka address store kar sakta hai.', 'यूनरी & किसी वस्तु का पता लेता है। int * किसी int का पता संग्रहीत कर सकता है।'],
    distinction: ['An object’s address is different from the value stored in the object.', 'Object ka address aur usmein stored value alag cheezein hain.', 'वस्तु का पता उसमें संग्रहीत मान से भिन्न होता है।'],
    hints: [
      ['Decide what kind of information a pointer holds.', 'Decide karo pointer kis tarah ki information store karta hai.', 'तय करें कि पॉइंटर किस प्रकार की जानकारी संग्रहीत करता है।'],
      ['Separate the stored value from the place where it lives.', 'Stored value aur uski location ko alag socho.', 'संग्रहीत मान और उसके स्थान को अलग समझें।'],
      ['Choose an expression that names the location itself, without reading through a pointer.', 'Aisa expression chuno jo location de, bina pointer ke through value padhe.', 'ऐसा व्यंजक चुनें जो स्वयं स्थान बताए, बिना पॉइंटर से मान पढ़े।'],
    ],
  },
}
