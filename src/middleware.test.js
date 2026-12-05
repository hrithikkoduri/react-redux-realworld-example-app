import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { Provider } from 'react-redux';
import { createStore, combineReducers, applyMiddleware } from 'redux';
import { MemoryRouter } from 'react-router-dom';

import agent from './agent';
import { promiseMiddleware } from './middleware';
import authReducer from './reducers/auth';
import Login from './components/Login';

it('re-enables Sign in when the login request fails without an HTTP response', async () => {
  // A network-style failure: the error has no `response` property at all,
  // which is what superagent rejects with on DNS / refused / offline / CORS.
  agent.Auth.login = jest.fn(() =>
    Promise.reject(new Error('Network Error'))
  );

  const store = createStore(
    combineReducers({ auth: authReducer }),
    applyMiddleware(promiseMiddleware)
  );

  const container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    ReactDOM.render(
      <Provider store={store}>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </Provider>,
      container
    );
  });

  // A submit dispatches LOGIN with the rejected promise; ASYNC_START sets
  // inProgress, so the button starts out disabled.
  await act(async () => {
    Simulate.submit(container.querySelector('form'));
    await new Promise(resolve => setTimeout(resolve, 0));
  });

  expect(store.getState().auth.inProgress).toBe(false);
  expect(container.querySelector('button').disabled).toBe(false);
  expect(store.getState().auth.errors).toEqual({
    request: ['unable to reach the server']
  });

  ReactDOM.unmountComponentAtNode(container);
  document.body.removeChild(container);
});

it('passes the response body through unchanged when the server answers with an error status', async () => {
  const body = { errors: { 'email or password': ['is invalid'] } };
  const error = new Error('Unprocessable Entity');
  error.response = { status: 422, body };
  agent.Auth.login = jest.fn(() => Promise.reject(error));

  const store = createStore(
    combineReducers({ auth: authReducer }),
    applyMiddleware(promiseMiddleware)
  );

  const container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    ReactDOM.render(
      <Provider store={store}>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </Provider>,
      container
    );
  });

  await act(async () => {
    Simulate.submit(container.querySelector('form'));
    await new Promise(resolve => setTimeout(resolve, 0));
  });

  expect(store.getState().auth.inProgress).toBe(false);
  expect(store.getState().auth.errors).toBe(body.errors);
  expect(container.querySelector('button').disabled).toBe(false);

  ReactDOM.unmountComponentAtNode(container);
  document.body.removeChild(container);
});
