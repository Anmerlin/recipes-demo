'use strict';

/*
  Скрипт подключен с defer: он выполняется после разбора HTML,
  поэтому все элементы страницы уже есть в DOM.
  Каждый блок сначала проверяет, что нужные элементы найдены (не null),
  и только потом назначает обработчики.
*/

/*
  Общая функция для эффектов прокрутки: ставит класс элементу,
  когда страница прокручена дальше порога, и снимает его обратно.
  Порог передается функцией, чтобы при каждом событии брать актуальный размер
  (высота header и окна меняется при resize).
*/
const toggleClassOnScroll = (element, className, getThreshold) => {
  const update = () => {
    element.classList.toggle(className, window.scrollY > getThreshold());
  };

  window.addEventListener('scroll', update, { passive: true });
  // Синхронизируем состояние сразу: страница может открыться уже прокрученной.
  update();
};

/* 1. Избранное: кнопка-переключатель и счетчик */

const favoriteButton = document.querySelector('[data-favorite-toggle]');
const favoriteCount = document.querySelector('[data-favorite-count]');

if (favoriteButton && favoriteCount) {
  // Начальное состояние читаем из разметки, чтобы данные и DOM не расходились.
  let isFavorite = favoriteButton.getAttribute('aria-pressed') === 'true';
  let count = Number(favoriteCount.textContent);

  // Одна функция переносит состояние в DOM: класс, ARIA-атрибут и текст счетчика.
  const renderFavorite = () => {
    favoriteButton.classList.toggle('recipe-meta__favorite--active', isFavorite);
    favoriteButton.setAttribute('aria-pressed', String(isFavorite));
    favoriteCount.textContent = count;
  };

  favoriteButton.addEventListener('click', () => {
    isFavorite = !isFavorite;
    count += isFavorite ? 1 : -1;
    renderFavorite();
  });

  renderFavorite();
}

/* 2. Фильтрация популярных тегов по тексту в поле поиска */

const searchInput = document.querySelector('#recipe-query');
const tags = document.querySelectorAll('[data-tag]');
const tagsStatus = document.querySelector('[data-tags-status]');

if (searchInput && tags.length > 0 && tagsStatus) {
  const filterTags = () => {
    // trim() убирает случайные пробелы, toLowerCase() делает сравнение без учета регистра.
    const query = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;

    tags.forEach((tag) => {
      const isMatch = tag.textContent.toLowerCase().includes(query);
      tag.classList.toggle('recipe-search__tag--hidden', !isMatch);

      if (isMatch) {
        visibleCount += 1;
      }
    });

    // Пустой ввод совпадает со всеми тегами, поэтому сообщение появляется только при нуле совпадений.
    tagsStatus.textContent = visibleCount === 0 ? 'Теги не найдены' : '';
  };

  searchInput.addEventListener('input', filterTags);
  filterTags();
}

/* 3. Header: фон после прокрутки на высоту header, скрытие при прокрутке вниз */

const header = document.querySelector('.site-header');

if (header) {
  // Высота header нужна CSS для отступа контента на узких экранах (переменная --header-height).
  const updateHeaderHeight = () => {
    document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
  };

  // ResizeObserver срабатывает при любом изменении размера header:
  // смена ширины окна, перенос пунктов меню, догрузка web-шрифтов.
  // Первый вызов происходит сразу после начала наблюдения.
  new ResizeObserver(updateHeaderHeight).observe(header);

  toggleClassOnScroll(header, 'site-header--scroll', () => header.offsetHeight);

  // Направление прокрутки определяем сравнением с прошлым значением scrollY.
  // Вниз (и header уже не в начале страницы) — прячем, вверх — показываем.
  let lastScrollY = window.scrollY;

  const updateHeaderVisibility = () => {
    const currentScrollY = window.scrollY;
    const isScrollingDown = currentScrollY > lastScrollY;

    header.classList.toggle('site-header--hidden', isScrollingDown && currentScrollY > header.offsetHeight);
    lastScrollY = currentScrollY;
  };

  window.addEventListener('scroll', updateHeaderVisibility, { passive: true });
}

/* 4. Кнопка «Наверх»: появляется после прокрутки на высоту окна */

const scrollUpButton = document.querySelector('[data-scroll-up]');
const headerLogo = document.querySelector('.site-header__logo');

if (scrollUpButton) {
  toggleClassOnScroll(scrollUpButton, 'scroll-up--show', () => document.documentElement.clientHeight);

  scrollUpButton.addEventListener('click', () => {
    // Без behavior: 'smooth' действует CSS scroll-behavior,
    // который уже отключает плавность при prefers-reduced-motion.
    window.scrollTo({ top: 0 });

    // Наверху кнопка скрывается, поэтому фокус переносим на первый элемент страницы,
    // иначе пользователь клавиатуры теряет позицию.
    if (headerLogo) {
      headerLogo.focus({ preventScroll: true });
    }
  });
}

/* 5. Прелоадер: скрывается, когда страница полностью загружена */

const preloader = document.querySelector('[data-preloader]');

if (preloader) {
  const hidePreloader = () => {
    // Если загрузка шла дольше 5 секунд, прелоадер уже скрыла CSS-страховка:
    // header давно виден, поэтому без выезда просто убираем элемент.
    if (getComputedStyle(preloader).visibility === 'hidden') {
      preloader.remove();
      return;
    }

    preloader.classList.add('preloader--hidden');

    // После fade-out элемент больше не нужен в DOM.
    // При prefers-reduced-motion transition отключен и transitionend не наступит — удаляем сразу.
    if (parseFloat(getComputedStyle(preloader).transitionDuration) > 0) {
      preloader.addEventListener('transitionend', () => preloader.remove(), { once: true });
    } else {
      preloader.remove();
    }

    // Header выезжает одновременно с исчезновением прелоадера.
    if (header) {
      header.classList.add('site-header--enter');
    }
  };

  // load наступает после загрузки изображений, шрифтов и стилей,
  // поэтому прелоадер держится ровно столько, сколько грузится страница, без искусственной задержки.
  if (document.readyState === 'complete') {
    hidePreloader();
  } else {
    window.addEventListener('load', hidePreloader, { once: true });
  }
}

/* 6. Категории: данные из базы через API */

// Раньше здесь был адрес статического файла data/categories.json.
// Теперь категории хранятся в MySQL, а PHP-скрипт отдает их в том же JSON-формате,
// поэтому код загрузки и отрисовки ниже не изменился.
const CATEGORIES_URL = 'api/categories.php';

/*
  Загрузка категорий. Функция асинхронная: await ждет ответ сервера,
  не блокируя страницу. Результат — массив объектов категорий.
*/
const fetchCategories = async () => {
  const response = await fetch(CATEGORIES_URL);

  // fetch отклоняет промис только при сетевой ошибке.
  // Ответы 404 или 500 приходят как обычный response, поэтому статус проверяем сами.
  if (!response.ok) {
    throw new Error(`Сервер ответил ${response.status} ${response.statusText}`);
  }

  return response.json();
};

const categoriesList = document.querySelector('[data-categories-list]');
const categoriesStatus = document.querySelector('[data-categories-status]');
const categoriesRetry = document.querySelector('[data-categories-retry]');
const categoryTemplate = document.querySelector('#category-card-template');

if (categoriesList && categoriesStatus && categoriesRetry && categoryTemplate) {
  // Одна карточка: копия шаблона, данные вставляются как текст, а не как HTML.
  const createCategoryCard = (category) => {
    const card = categoryTemplate.content.firstElementChild.cloneNode(true);

    card.querySelector('.category-card__icon').src = category.icon;
    card.querySelector('.category-card__title').textContent = category.title;
    card.querySelector('.category-card__text').textContent = category.text;

    return card;
  };

  const loadCategories = async () => {
    // Состояние «загрузка»: сообщение видно, кнопка повтора скрыта.
    categoriesList.setAttribute('aria-busy', 'true');
    categoriesStatus.textContent = 'Загружаем категории…';
    categoriesRetry.hidden = true;

    try {
      const categories = await fetchCategories();

      // replaceChildren() заменяет содержимое списка целиком: повторная загрузка не дублирует карточки.
      categoriesList.replaceChildren(...categories.map(createCategoryCard));
      categoriesStatus.textContent = categories.length === 0 ? 'Категорий пока нет' : '';
    } catch (error) {
      // Пользователь видит понятное сообщение и может повторить запрос, подробности — в Console.
      console.error('Не удалось загрузить категории:', error);
      categoriesStatus.textContent = 'Не удалось загрузить категории. Проверьте соединение и попробуйте еще раз.';
      categoriesRetry.hidden = false;
    } finally {
      // finally выполняется и после успеха, и после ошибки.
      categoriesList.removeAttribute('aria-busy');
    }
  };

  categoriesRetry.addEventListener('click', async () => {
    await loadCategories();

    // После успешного повтора кнопка скрывается вместе с фокусом.
    // Переносим фокус на заголовок раздела, чтобы пользователь клавиатуры не потерял позицию.
    if (categoriesRetry.hidden) {
      const categoriesTitle = document.querySelector('#categories-title');

      if (categoriesTitle) {
        categoriesTitle.setAttribute('tabindex', '-1');
        categoriesTitle.focus();
      }
    }
  });

  loadCategories();
}

/* 7. Проверка форм: общие функции для всех форм страницы */

/*
  Браузер уже знает правила полей из HTML-атрибутов (required, type="email", minlength, pattern, min/max)
  и записывает результат проверки в field.validity. Формы помечены novalidate:
  стандартные всплывающие подсказки отключены, а текст ошибки мы показываем сами — рядом с полем.
  Клиентская проверка помогает пользователю, но не защищает данные: сервер обязан проверить все заново.
*/
// Склонение слова после числа: 1 символ, 3 символа, 8 символов.
const pluralize = (count, [one, few, many]) => {
  const lastTwo = count % 100;
  const last = count % 10;

  if (lastTwo >= 11 && lastTwo <= 14) {
    return many;
  }

  if (last === 1) {
    return one;
  }

  return last >= 2 && last <= 4 ? few : many;
};

const SYMBOL_FORMS = ['символ', 'символа', 'символов'];

const getErrorMessage = (field) => {
  const { validity } = field;

  if (validity.valid) {
    return '';
  }

  if (validity.valueMissing) {
    if (field.type === 'radio' || field.tagName === 'SELECT') {
      return 'Выберите один из вариантов';
    }

    return 'Заполните это поле';
  }

  if (validity.typeMismatch && field.type === 'email') {
    return 'Введите email в формате name@example.com';
  }

  if (validity.tooShort) {
    return `Минимум ${field.minLength} ${pluralize(field.minLength, SYMBOL_FORMS)}, сейчас ${field.value.length}`;
  }

  if (validity.tooLong) {
    return `Максимум ${field.maxLength} ${pluralize(field.maxLength, SYMBOL_FORMS)}`;
  }

  if (validity.patternMismatch) {
    return field.dataset.patternMessage || 'Значение не подходит по формату';
  }

  if (validity.badInput) {
    return 'Введите число';
  }

  if (validity.rangeUnderflow) {
    return `Не меньше ${field.min}`;
  }

  if (validity.rangeOverflow) {
    return `Не больше ${field.max}`;
  }

  if (validity.stepMismatch) {
    return `Значение должно быть кратно ${field.step}`;
  }

  // customError: сообщение задано через setCustomValidity() для правил, которых нет в HTML.
  return field.validationMessage;
};

// Показывает или убирает ошибку одного поля: текст под полем и aria-invalid для скринридера.
const validateField = (field) => {
  const message = getErrorMessage(field);
  const error = field.closest('[data-field]')?.querySelector('[data-error]');

  if (error) {
    error.textContent = message;
  }

  // У группы радиокнопок состояние ставим на все кнопки группы.
  const targets = field.type === 'radio' ? field.form.elements[field.name] : [field];

  targets.forEach((target) => {
    if (message) {
      target.setAttribute('aria-invalid', 'true');
    } else {
      target.removeAttribute('aria-invalid');
    }
  });

  return message === '';
};

// Проверяет все поля формы и возвращает первое поле с ошибкой (или null).
const validateForm = (form) => {
  let firstInvalid = null;
  const checkedGroups = new Set();

  Array.from(form.elements).forEach((field) => {
    // willValidate = false у кнопок, fieldset и отключенных полей.
    if (!field.willValidate) {
      return;
    }

    // Группу радиокнопок проверяем один раз.
    if (field.type === 'radio') {
      if (checkedGroups.has(field.name)) {
        return;
      }

      checkedGroups.add(field.name);
    }

    if (!validateField(field) && !firstInvalid) {
      firstInvalid = field;
    }
  });

  return firstInvalid;
};

// Убирает все сообщения формы: ошибки полей, aria-invalid и статус.
const clearFormMessages = (form) => {
  form.querySelectorAll('[data-error]').forEach((error) => {
    error.textContent = '';
  });

  form.querySelectorAll('[aria-invalid]').forEach((field) => {
    field.removeAttribute('aria-invalid');
  });

  const status = form.querySelector('[data-form-status]');

  if (status) {
    status.textContent = '';
  }
};

/*
  Ошибки от сервера (ответ 422) показываем так же, как ошибки браузера: текст у поля и aria-invalid.
  errors — объект «имя поля → сообщение» из ответа API. Возвращает первое поле с ошибкой в порядке формы.
  Когда пользователь исправит поле, enableLiveValidation пересчитает его по правилам браузера.
*/
const showServerErrors = (form, errors) => {
  let firstInvalid = null;

  Array.from(form.elements).forEach((field) => {
    const message = errors[field.name];

    // У группы радиокнопок сообщение одно: после первой кнопки остальные уже помечены.
    if (!message || field.getAttribute('aria-invalid') === 'true') {
      return;
    }

    const error = field.closest('[data-field]')?.querySelector('[data-error]');

    if (error) {
      error.textContent = message;
    }

    const targets = field.type === 'radio' ? form.elements[field.name] : [field];

    targets.forEach((target) => target.setAttribute('aria-invalid', 'true'));
    firstInvalid = firstInvalid || field;
  });

  return firstInvalid;
};

/*
  Пока пользователь впервые заполняет поле, ошибки не показываем.
  Если ошибка уже показана, проверяем поле заново при каждом изменении — сообщение исчезнет, как только значение станет верным.
*/
const enableLiveValidation = (form) => {
  const revalidate = (event) => {
    const field = event.target;

    if (field.willValidate && field.getAttribute('aria-invalid') === 'true') {
      validateField(field);
    }
  };

  form.addEventListener('input', revalidate);
  form.addEventListener('change', revalidate);
};

/* 8. Окно входа и регистрации */

/*
  Запомненный логин хранится в localStorage: строка по ключу, только в этом браузере,
  видна в DevTools → Application → Local Storage. Это удобство, а не вход в аккаунт:
  пароли, токены и другие секреты в localStorage не кладем.
  Доступ к хранилищу может быть запрещен настройками браузера, поэтому обращения обернуты в try/catch.
*/

// Лекция 8. Состояние интерфейса не дает прав: PHP проверяет сессию заново.
const authState = { user: null, csrfToken: '' };
const authAccount = document.querySelector('[data-auth-account]');
const authName = document.querySelector('[data-auth-name]');
const authLogout = document.querySelector('[data-logout]');
const renderAuth = () => {
  const label = document.querySelector('[data-auth-status]');
  const signedIn = Boolean(authState.user);
  if (label) label.textContent = signedIn ? 'Вы вошли.' : 'Вы не вошли. Чтение доступно всем, добавление — после входа.';
  if (authName) {
    authName.textContent = authState.user?.name ?? '';
    authName.title = authName.textContent;
  }
  if (authAccount) authAccount.hidden = !signedIn;
  document.querySelectorAll('[data-auth-open]').forEach((button) => { button.hidden = signedIn; });
};
const loadSession = async () => {
  const response = await fetch('api/session.php', { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error('Не удалось проверить сессию');
  const data = await response.json();
  authState.user = data.user;
  authState.csrfToken = data.csrfToken;
  renderAuth();
};

let pendingSession = null;
const refreshSession = () => {
  // Форма может понадобиться до завершения первого запроса сессии.
  pendingSession ??= loadSession().finally(() => { pendingSession = null; });
  return pendingSession;
};
const submitAuth = async (form, input) => {
  if (form.dataset.sending === 'true') return false;
  const status = form.querySelector('[data-form-status]');
  const button = form.querySelector('[type="submit"]');
  form.dataset.sending = 'true'; if (button) button.disabled = true;
  clearFormMessages(form); status.textContent = 'Отправляем…';
  try {
    if (!authState.csrfToken) await refreshSession();
    const response = await fetch(form.action, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': authState.csrfToken },
      body: JSON.stringify(input),
    });
    const data = await response.json();
    if (!response.ok) {
      status.textContent = data.error || 'Не удалось выполнить действие';
      if (data.errors) showServerErrors(form, data.errors)?.focus();
      if (response.status === 403) await refreshSession();
      return false;
    }
    if (data.user) { authState.user = data.user; authState.csrfToken = data.csrfToken; renderAuth(); }
    status.textContent = data.message || 'Вход выполнен'; return true;
  } catch { status.textContent = 'Сервер недоступен. Поля оставлены на месте.'; return false; }
  finally { delete form.dataset.sending; if (button) button.disabled = false; }
};
authLogout?.addEventListener('click', async (event) => {
  const button = event.currentTarget; button.disabled = true;
  try {
    const response = await fetch('api/logout.php', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': authState.csrfToken } });
    if (response.status === 403) {
      await refreshSession();
      if (authState.user) {
        document.querySelector('[data-auth-status]').textContent = 'Сессия обновилась. Повторите выход.';
        return;
      }
    } else {
      if (!response.ok) throw new Error();
      authState.user = null;
      authState.csrfToken = '';
      renderAuth();
    }
    document.querySelector('[data-auth-open="login"]')?.focus();
  } catch { const label = document.querySelector('[data-auth-status]'); if (label) label.textContent = 'Не удалось выйти. Обновите страницу и повторите.'; }
  finally { button.disabled = false; }
});
refreshSession().catch(() => {
  const label = document.querySelector('[data-auth-status]');
  if (label) label.textContent = 'Проверка входа недоступна. Проверьте запуск PHP и базы.';
});

const SAVED_LOGIN_KEY = 'recipes:login';

const readSavedLogin = () => {
  try {
    return localStorage.getItem(SAVED_LOGIN_KEY);
  } catch {
    return null;
  }
};

// Возвращает true, если запись в хранилище удалась.
const saveLogin = (login) => {
  try {
    if (login) {
      localStorage.setItem(SAVED_LOGIN_KEY, login);
    } else {
      localStorage.removeItem(SAVED_LOGIN_KEY);
    }

    return true;
  } catch {
    // Хранилище недоступно: форма работает и без запоминания.
    return false;
  }
};

const authDialog = document.querySelector('[data-auth-dialog]');
const authOpenButtons = document.querySelectorAll('[data-auth-open]');

if (authDialog && authOpenButtons.length > 0) {
  const panels = authDialog.querySelectorAll('[data-auth-panel]');
  const loginForm = authDialog.querySelector('[data-login-form]');
  const registerForm = authDialog.querySelector('[data-register-form]');
  const closeButton = authDialog.querySelector('[data-auth-close]');

  // Показывает одну панель (вход или регистрация) и связывает заголовок окна с ее заголовком.
  const showAuthPanel = (name) => {
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.authPanel !== name;

      if (!panel.hidden) {
        authDialog.setAttribute('aria-labelledby', panel.getAttribute('aria-labelledby'));

        // Фокус — на первое незаполненное поле видимой формы (логин может быть подставлен из хранилища).
        const inputs = Array.from(panel.querySelectorAll('input:not([type="checkbox"])'));
        const firstEmpty = inputs.find((input) => input.value === '') || inputs[0];
        firstEmpty?.focus();
      }
    });
  };

  // Если логин сохранен, подставляем его и оставляем отмеченным флажок «Запомнить».
  const fillSavedLogin = () => {
    const savedLogin = readSavedLogin();

    if (loginForm && savedLogin) {
      loginForm.elements.login.value = savedLogin;
      loginForm.elements.remember.checked = true;
    }
  };

  authOpenButtons.forEach((button) => {
    button.addEventListener('click', () => {
      fillSavedLogin();
      authDialog.showModal();
      showAuthPanel(button.dataset.authOpen);
    });
  });

  authDialog.querySelectorAll('[data-auth-switch]').forEach((button) => {
    button.addEventListener('click', () => showAuthPanel(button.dataset.authSwitch));
  });

  if (closeButton) {
    closeButton.addEventListener('click', () => authDialog.close());
  }

  // Клик по затемненной подложке: target — сам <dialog>, а не его содержимое.
  authDialog.addEventListener('click', (event) => {
    if (event.target === authDialog) {
      authDialog.close();
    }
  });

  // При закрытии (кнопка, подложка, Esc) формы возвращаются в исходное состояние.
  authDialog.addEventListener('close', () => {
    [loginForm, registerForm].forEach((form) => {
      if (form) {
        form.reset();
        clearFormMessages(form);
      }
    });
  });

  if (loginForm) {
    enableLiveValidation(loginForm);

    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const firstInvalid = validateForm(loginForm);
      if (firstInvalid) { firstInvalid.focus(); return; }
      const { login, remember, password } = loginForm.elements;
      const ok = await submitAuth(loginForm, { login: login.value.trim(), password: password.value });
      if (ok) {
        saveLogin(remember.checked ? login.value.trim() : null);
        password.value = '';
        authDialog.close();
        authLogout?.focus();
      }
    });
  }

  if (registerForm) {
    const password = registerForm.elements.password;
    const passwordRepeat = registerForm.elements.passwordRepeat;

    // Совпадение паролей нельзя описать атрибутом, поэтому задаем ошибку через setCustomValidity().
    const checkPasswordsMatch = () => {
      const isMismatch = passwordRepeat.value !== '' && passwordRepeat.value !== password.value;
      passwordRepeat.setCustomValidity(isMismatch ? 'Пароли не совпадают' : '');
    };

    // Имя из одних пробелов required не ловит: пробел — тоже символ.
    const checkNameNotBlank = () => {
      const name = registerForm.elements.name;
      const isBlank = name.value !== '' && name.value.trim() === '';
      name.setCustomValidity(isBlank ? 'Имя не может состоять из пробелов' : '');
    };

    registerForm.addEventListener('input', (event) => {
      if (event.target === password || event.target === passwordRepeat) {
        checkPasswordsMatch();

        // Пароль изменили после ошибки «не совпадают» — пересчитываем сообщение у повтора.
        if (passwordRepeat.getAttribute('aria-invalid') === 'true') {
          validateField(passwordRepeat);
        }
      }

      if (event.target === registerForm.elements.name) {
        checkNameNotBlank();
      }
    });

    enableLiveValidation(registerForm);

    registerForm.addEventListener('submit', async (event) => {
      event.preventDefault(); checkPasswordsMatch(); checkNameNotBlank();
      const firstInvalid = validateForm(registerForm);
      if (firstInvalid) { firstInvalid.focus(); return; }
      const input = Object.fromEntries(new FormData(registerForm));
      if (await submitAuth(registerForm, input)) { password.value = ''; passwordRepeat.value = ''; }
    });
  }
}

/* 9. Новые рецепты: чтение из базы через API */

const RECIPES_URL = 'api/recipes.php';

// Сервер хранит код сложности (easy), а пользователю показываем подпись.
const DIFFICULTY_LABELS = {
  easy: 'Легко',
  medium: 'Средне',
  hard: 'Сложно',
};

const recipesList = document.querySelector('[data-recipes-list]');
const recipesStatus = document.querySelector('[data-recipes-status]');
const recipesRetry = document.querySelector('[data-recipes-retry]');
const recipeItemTemplate = document.querySelector('#recipe-item-template');

const createRecipeItem = (recipe) => {
  const item = recipeItemTemplate.content.firstElementChild.cloneNode(true);
  const ingredientsList = item.querySelector('.recipe-item__ingredients');

  item.querySelector('.recipe-item__title').textContent = recipe.title;
  item.querySelector('.recipe-item__meta').textContent = `${recipe.categoryTitle} · ${recipe.time} мин · ${DIFFICULTY_LABELS[recipe.difficulty]}`;

  // Название и ингредиенты ввел пользователь — только textContent, никакого innerHTML.
  ingredientsList.replaceChildren(...recipe.ingredients.map((ingredient) => {
    const li = document.createElement('li');
    li.textContent = ingredient;
    return li;
  }));

  return item;
};

// Объявлена на верхнем уровне: форма «Добавить рецепт» вызывает ее после сохранения.
const loadRecentRecipes = async () => {
  if (!recipesList || !recipesStatus || !recipesRetry || !recipeItemTemplate) {
    return;
  }

  recipesList.setAttribute('aria-busy', 'true');
  recipesStatus.textContent = 'Загружаем рецепты…';
  recipesRetry.hidden = true;

  try {
    const response = await fetch(RECIPES_URL);

    if (!response.ok) {
      throw new Error(`Сервер ответил ${response.status} ${response.statusText}`);
    }

    const recipes = await response.json();

    recipesList.replaceChildren(...recipes.map(createRecipeItem));
    recipesStatus.textContent = recipes.length === 0 ? 'Рецептов пока нет — добавьте первый' : '';
  } catch (error) {
    console.error('Не удалось загрузить рецепты:', error);
    recipesStatus.textContent = 'Не удалось загрузить рецепты. Попробуйте еще раз.';
    recipesRetry.hidden = false;
  } finally {
    recipesList.removeAttribute('aria-busy');
  }
};

if (recipesRetry) {
  recipesRetry.addEventListener('click', loadRecentRecipes);
}

loadRecentRecipes();

/* 10. Форма «Добавить рецепт»: проверка в браузере, отправка на сервер и ответ API */

const recipeForm = document.querySelector('[data-recipe-form]');
const recipePreview = document.querySelector('[data-recipe-preview]');
const recipeJson = document.querySelector('[data-recipe-json]');

if (recipeForm && recipePreview && recipeJson) {
  const { title, ingredients, photo } = recipeForm.elements;
  const categorySelect = recipeForm.querySelector('[data-category-select]');
  const categoryHint = recipeForm.querySelector('[data-category-hint]');
  const status = recipeForm.querySelector('[data-form-status]');
  const submitButton = recipeForm.querySelector('[data-recipe-submit]');
  const MAX_PHOTO_SIZE = 2 * 1024 * 1024; // 2 МБ в байтах

  // Список категорий — те же данные, что и у карточек: одна точка правды для всей страницы.
  const loadCategoryOptions = async () => {
    categorySelect.disabled = true;
    categoryHint.textContent = 'Загружаем список категорий…';

    try {
      const categories = await fetchCategories();
      const options = categories.map((category) => new Option(category.title, category.id));

      categorySelect.append(...options);
      categoryHint.textContent = '';
    } catch (error) {
      console.error('Не удалось загрузить категории для формы:', error);
      categoryHint.textContent = 'Список категорий не загрузился. Обновите страницу, чтобы попробовать еще раз.';
    } finally {
      categorySelect.disabled = false;
    }
  };

  // Ингредиенты: строки без пустых и без лишних пробелов по краям.
  const parseIngredients = (text) => text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');

  // Правила, которых нет в HTML-атрибутах, задаем через setCustomValidity().
  const checkCustomRules = () => {
    const isBlankTitle = title.value !== '' && title.value.trim() === '';
    title.setCustomValidity(isBlankTitle ? 'Название не может состоять из пробелов' : '');

    const ingredientCount = parseIngredients(ingredients.value).length;
    const isTooFewIngredients = ingredients.value !== '' && ingredientCount < 2;
    ingredients.setCustomValidity(isTooFewIngredients ? `Нужно минимум два ингредиента, сейчас ${ingredientCount}` : '');

    const file = photo.files[0];
    const isTooLarge = file !== undefined && file.size > MAX_PHOTO_SIZE;
    photo.setCustomValidity(isTooLarge ? 'Файл больше 2 МБ, выберите изображение поменьше' : '');
  };

  // Данные формы → объект для отправки. Числа приводим к числам, текст ингредиентов — к массиву.
  // Фото в объект не входит: загрузку файлов на сервер разберем отдельно.
  const collectRecipe = () => {
    const formData = new FormData(recipeForm);

    return {
      title: formData.get('title').trim(),
      category: formData.get('category'),
      time: Number(formData.get('time')),
      difficulty: formData.get('difficulty'),
      ingredients: parseIngredients(formData.get('ingredients')),
    };
  };

  /*
    Отправка на сервер. Адрес берем из action формы — он один для HTML и JavaScript.
    Content-Type сообщает PHP, что в теле JSON: такой запрос читают из php://input, а не из $_POST.
    API отвечает JSON и при успехе (201), и при ошибке проверки (422), поэтому тело читаем в обоих случаях.
  */
  const saveRecipe = async (recipe) => {
    const response = await fetch(recipeForm.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': authState.csrfToken },
      credentials: 'same-origin',
      body: JSON.stringify(recipe),
    });

    // Если PHP упал до отправки JSON (например, синтаксическая ошибка), тело — не JSON: data будет null.
    const data = await response.json().catch(() => null);

    return { status: response.status, data };
  };

  let isSaving = false;

  recipeForm.addEventListener('input', checkCustomRules);
  recipeForm.addEventListener('change', checkCustomRules);
  enableLiveValidation(recipeForm);

  recipeForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Повторное нажатие, пока ждем ответ, не должно создать второй такой же рецепт.
    if (isSaving) {
      return;
    }

    checkCustomRules();

    const firstInvalid = validateForm(recipeForm);

    if (firstInvalid) {
      status.textContent = '';
      recipePreview.hidden = true;
      firstInvalid.focus();
      return;
    }

    isSaving = true;
    submitButton?.setAttribute('aria-disabled', 'true');
    status.textContent = 'Сохраняем рецепт…';

    try {
      const { status: code, data } = await saveRecipe(collectRecipe());

      if (code === 201 && data) {
        // reset очищает поля, а обработчик reset ниже — сообщения и старый ответ.
        recipeForm.reset();
        recipeJson.textContent = JSON.stringify(data, null, 2);
        recipePreview.hidden = false;
        status.textContent = `Рецепт «${data.title}» сохранен`;
        loadRecentRecipes();
      } else if (code === 401 || code === 403) {
        status.textContent = code === 401 ? 'Войдите, затем повторите сохранение. Данные на месте.' : 'Сессия обновилась. Повторите сохранение. Данные на месте.';
        await refreshSession();
      } else if (code === 422 && data && data.errors) {
        // Браузерную проверку прошли, но сервер нашел ошибки: показываем их у полей.
        recipePreview.hidden = true;
        status.textContent = 'Сервер не принял данные: исправьте отмеченные поля.';
        showServerErrors(recipeForm, data.errors)?.focus();
      } else {
        throw new Error(`Сервер ответил ${code}${data && data.error ? `: ${data.error}` : ''}`);
      }
    } catch (error) {
      // Сеть недоступна, сервер вернул 500 или не JSON. Введенные данные остаются в форме.
      console.error('Не удалось сохранить рецепт:', error);
      recipePreview.hidden = true;
      status.textContent = 'Не удалось сохранить рецепт. Данные формы на месте — попробуйте еще раз.';
    } finally {
      isSaving = false;
      submitButton?.removeAttribute('aria-disabled');
    }
  });

  // Кнопка «Очистить» (type="reset") очищает поля; сообщения и предпросмотр убираем сами.
  recipeForm.addEventListener('reset', () => {
    clearFormMessages(recipeForm);
    recipePreview.hidden = true;
    recipeJson.textContent = '';
  });

  loadCategoryOptions();
}
