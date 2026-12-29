---
title: "SQL для системного аналитика"
part: 3
chapter: 5
order: 2
kind: chapter
status: draft
---

**Этап:** 3 из 8.  
**Время:** 120–150 минут.  
**Результат главы:** запросы, которые проверяют сценарии проекта, находят связанные сущности и выявляют расхождения в данных.

SQL нужен аналитику не для администрирования СУБД, а для проверки фактов: действительно ли данные соответствуют правилам, сколько записей затронет изменение, нет ли «сирот», дублей и недопустимых статусов. Умение читать и писать запросы делает требования проверяемыми.

## Порядок выполнения запроса

Порядок написания SQL не совпадает с порядком выполнения:

```text
FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT
```

Понимание этого порядка объясняет, почему:

- условие на таблицу лучше писать в `WHERE`, а не в `SELECT`;
- `WHERE` не видит результат агрегации — для него есть `HAVING`;
- алиасы из `SELECT` не всегда доступны в `WHERE`;
- `ORDER BY` применяется после группировки и отбора.

## Учебная база: интернет-магазин

Для примеров используем схему:

```text
customers(id, name, email, created_at)
orders(id, customer_id, status, total_amount, created_at, paid_at)
order_items(id, order_id, product_id, quantity, unit_price)
products(id, title, price, is_active)
payments(id, order_id, status, amount, provider_payment_id, created_at)
```

Все данные в примерах учебные. Статусы заказа: `created`, `awaiting_payment`, `paid`, `shipped`, `delivered`, `cancelled`.

## Базовый SELECT

```sql
SELECT id, status, total_amount, created_at
FROM orders
WHERE status = 'paid'
ORDER BY created_at DESC
LIMIT 10;
```

Что важно помнить:

- `DISTINCT` убирает дубликаты строк результата, но не лечит ошибки соединений;
- `IN` удобен для списка значений, `BETWEEN` — для диапазона включительно;
- `LIKE 'Иван%'` ищет по шаблону, `%` — любая последовательность, `_` — один символ;
- `ORDER BY` без `LIMIT` на больших таблицах может быть тяжёлым.

## Работа с NULL

```sql
-- Заказы, которые ещё не оплачены
SELECT id, status
FROM orders
WHERE paid_at IS NULL;

-- Оплаченные заказы с датой оплаты
SELECT id, paid_at
FROM orders
WHERE status = 'paid' AND paid_at IS NOT NULL;
```

Не используйте `paid_at = NULL` — условие не сработает. В агрегациях помните: `COUNT(column)` не считает `NULL`, а `COUNT(*)` считает все строки. `SUM` и `AVG` игнорируют `NULL`; при необходимости используйте `COALESCE`.

## Агрегация и группировка

```sql
-- Количество заказов и сумма по статусам
SELECT status,
       COUNT(*) AS orders_count,
       SUM(total_amount) AS total_sum
FROM orders
GROUP BY status
HAVING COUNT(*) > 5
ORDER BY orders_count DESC;
```

- `WHERE` фильтрует строки до группировки;
- `HAVING` фильтрует группы после агрегации;
- в `SELECT` при `GROUP BY` перечисляйте только сгруппированные поля и агрегаты.

Частый аналитический вопрос: «Сколько заказов перешло в оплату за месяц и какова конверсия?» Для него понадобятся условия по датам, агрегаты и, возможно, CTE.

## Соединения таблиц

| Вид JOIN | Что возвращает |
|---|---|
| `INNER JOIN` | Только строки, у которых есть совпадение в обеих таблицах |
| `LEFT JOIN` | Все строки левой таблицы и совпадения справа |
| `RIGHT JOIN` | Все строки правой таблицы и совпадения слева |
| `FULL JOIN` | Все строки обеих таблиц, если СУБД поддерживает |

Пример: заказы и их оплаты.

```sql
SELECT o.id AS order_id,
       o.status AS order_status,
       p.status AS payment_status,
       p.amount
FROM orders o
LEFT JOIN payments p ON p.order_id = o.id
ORDER BY o.created_at DESC;
```

Типичные ловушки:

1. **Дубликаты.** Если у заказа несколько позиций или платежей, `JOIN` размножит строки. Для подсчёта уникальных сущностей используйте `DISTINCT` или отдельные агрегаты.
2. **NULL в JOIN.** `LEFT JOIN` не найдёт совпадение, если в условии используется `NULL` некорректно. Проверяйте `IS NULL`.
3. **Самообъединение.** Полезно для поиска дублей: например, клиентов с одинаковым email.

```sql
SELECT c1.id, c1.email
FROM customers c1
JOIN customers c2
  ON c1.email = c2.email
 AND c1.id < c2.id;
```

## UNION и UNION ALL

`UNION` объединяет результаты и удаляет дубликаты, `UNION ALL` оставляет все строки и работает быстрее. Используйте `UNION ALL`, если дубликаты допустимы или вы уверены в их отсутствии.

```sql
SELECT id, 'order' AS source FROM orders WHERE status = 'paid'
UNION ALL
SELECT id, 'refund' AS source FROM payments WHERE status = 'refunded';
```

## Подзапросы и CTE

Подзапрос возвращает промежуточный результат внутри запроса. CTE (`WITH`) делает запрос читаемым и позволяет переиспользовать шаг.

```sql
WITH paid_orders AS (
  SELECT id, customer_id, total_amount
  FROM orders
  WHERE status = 'paid'
)
SELECT customer_id, COUNT(*) AS paid_count, SUM(total_amount) AS paid_sum
FROM paid_orders
GROUP BY customer_id;
```

Когда использовать:

- **Подзапрос** — короткая проверка или фильтр по результату;
- **CTE** — несколько логических шагов, повторное использование, отладка сложного запроса.

## Проверка данных и бизнес-правил

Аналитические проверки помогают найти расхождения:

```sql
-- 1. Записи без пары: позиции заказа без заказа
SELECT oi.*
FROM order_items oi
LEFT JOIN orders o ON o.id = oi.order_id
WHERE o.id IS NULL;

-- 2. Дубли по ключу
SELECT email, COUNT(*) AS cnt
FROM customers
GROUP BY email
HAVING COUNT(*) > 1;

-- 3. Бизнес-правило: оплаченный заказ должен иметь дату оплаты
SELECT id, status
FROM orders
WHERE status = 'paid' AND paid_at IS NULL;

-- 4. Сумма позиций не совпадает с суммой заказа
SELECT o.id, o.total_amount, SUM(oi.quantity * oi.unit_price) AS items_sum
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id, o.total_amount
HAVING o.total_amount <> SUM(oi.quantity * oi.unit_price);
```

Эти же запросы можно приложить к требованиям как способ проверки и к тест-плану как подготовку данных.

## Изменение данных в учебной среде

На учебной БД можно отработать `INSERT` и `UPDATE`, но всегда с условием и в транзакции:

```sql
BEGIN;

UPDATE orders
SET status = 'paid', paid_at = now()
WHERE id = '<учебный_id>' AND status = 'awaiting_payment';

-- проверьте количество затронутых строк, затем
COMMIT;
```

В продакшене изменение данных — отдельная операция с планом, резервной копией и согласованием. Аналитик описывает ожидаемый эффект и способ отката.

## Практика

1. Для модели своего проекта напишите 8–10 запросов:
   - выборка сущностей по статусу и дате;
   - поиск записей без связанной сущности;
   - поиск дублей;
   - агрегаты по статусам и периодам;
   - соединение 3+ таблиц;
   - запрос с подзапросом и запрос с CTE;
   - проверка одного бизнес-правила.
2. Для каждого запроса укажите, какое требование или правило он проверяет.
3. Объясните, что вернёт запрос при отсутствии данных и при `NULL` в ключевом поле.

## Результат проверки

- Запросы возвращают ожидаемый результат, включая случаи с `NULL` и отсутствующими связями.
- Понятны различия `INNER` и `LEFT JOIN`, `WHERE` и `HAVING`, `UNION` и `UNION ALL`.
- Запросы связаны с требованиями и бизнес-правилами.
- Ученик объясняет, почему выбранная модель данных поддерживает сценарии.
